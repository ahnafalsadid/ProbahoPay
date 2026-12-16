<?php
/**
 * Plugin Name:       Probaho Pay for WooCommerce
 * Plugin URI:        https://github.com/ahnafalsadid/ProbahoPay
 * Description:       Accept automated bKash & Nagad payments via your self-hosted Probaho Pay gateway.
 * Version:           1.0.0
 * Author:            Probaho Pay
 * License:           MIT
 * Requires Plugins:  woocommerce
 * WC requires at least: 7.0
 * WC tested up to:   9.6
 */

if (!defined('ABSPATH')) {
    exit;
}

// Declare WooCommerce High-Performance Order Storage (HPOS) compatibility
add_action('before_woocommerce_init', function () {
    if (class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class)) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true);
    }
});

// Register Gateway Class
add_filter('woocommerce_payment_gateways', function ($gateways) {
    $gateways[] = 'WC_Gateway_Probaho_Pay';
    return $gateways;
});

add_action('plugins_loaded', function () {
    if (!class_exists('WC_Payment_Gateway')) {
        return;
    }

    class WC_Gateway_Probaho_Pay extends WC_Payment_Gateway
    {
        public string $gateway_url = '';
        public string $secret_key = '';
        public string $webhook_secret = '';
        public string $provider = '';

        public function __construct()
        {
            $this->id                 = 'probaho_pay';
            $this->has_fields         = false;
            $this->method_title       = 'Probaho Pay (bKash & Nagad)';
            $this->method_description = 'Automated bKash & Nagad verification powered by your self-hosted Probaho Pay gateway.';
            $this->supports           = array('products');

            $this->init_form_fields();
            $this->init_settings();

            $this->enabled        = $this->get_option('enabled', 'no');
            $this->title          = $this->get_option('title', 'bKash / Nagad (Probaho Pay)');
            $this->description    = $this->get_option('description', 'Pay securely using bKash or Nagad and verify instantly with your TrxID.');
            $this->gateway_url    = untrailingslashit(trim((string) $this->get_option('gateway_url', '')));
            $this->secret_key     = trim((string) $this->get_option('secret_key', ''));
            $this->webhook_secret = trim((string) $this->get_option('webhook_secret', ''));
            $this->provider       = (string) $this->get_option('provider', '');

            add_action('woocommerce_update_options_payment_gateways_' . $this->id, array($this, 'process_admin_options'));
            add_action('woocommerce_api_probaho_pay_webhook', array($this, 'handle_webhook'));
        }

        public function init_form_fields(): void
        {
            $webhook_url = WC()->api_request_url('probaho_pay_webhook');

            $this->form_fields = array(
                'enabled' => array(
                    'title'   => 'Enable/Disable',
                    'type'    => 'checkbox',
                    'label'   => 'Enable Probaho Pay (bKash & Nagad)',
                    'default' => 'no',
                ),
                'title' => array(
                    'title'       => 'Checkout Title',
                    'type'        => 'text',
                    'description' => 'Payment method title shown to customers at checkout.',
                    'default'     => 'bKash / Nagad (Instant TrxID Verify)',
                    'desc_tip'    => true,
                ),
                'description' => array(
                    'title'       => 'Checkout Description',
                    'type'        => 'textarea',
                    'default'     => 'Pay via bKash or Nagad and confirm your order with Transaction ID.',
                ),
                'gateway_url' => array(
                    'title'       => 'Probaho Pay Gateway URL',
                    'type'        => 'url',
                    'description' => 'Base URL of your Probaho Pay server (e.g. https://pay.yourdomain.com — no trailing slash).',
                    'placeholder' => 'https://pay.yourdomain.com',
                ),
                'secret_key' => array(
                    'title'       => 'API Secret Key (sk_live_...)',
                    'type'        => 'password',
                    'description' => 'Generated in Probaho Pay → Dashboard → API & Webhooks.',
                ),
                'webhook_secret' => array(
                    'title'       => 'Webhook HMAC Secret',
                    'type'        => 'password',
                    'description' => sprintf(
                        'Copy "Webhook HMAC Secret" from Probaho Pay → Backend Settings. Callback URL sent automatically: <code>%s</code>',
                        esc_html($webhook_url)
                    ),
                ),
                'provider' => array(
                    'title'       => 'Lock Gateway Slug (Optional)',
                    'type'        => 'text',
                    'default'     => '',
                    'description' => 'Leave blank to show all enabled gateways on /gateways/[id], or enter a slug (e.g. bkash, nagad, rocket, mcash, cellfin) to jump straight to /pay/[id].',
                    'desc_tip'    => true,
                    ),
                ),
            );
        }

        public function process_payment($order_id): array
        {
            $order = wc_get_order($order_id);
            if (!$order) {
                wc_add_notice('Order not found.', 'error');
                return array('result' => 'failure');
            }

            if (empty($this->gateway_url) || empty($this->secret_key)) {
                wc_add_notice('Probaho Pay is not configured. Please contact the store owner.', 'error');
                return array('result' => 'failure');
            }

            $customer_name = trim($order->get_billing_first_name() . ' ' . $order->get_billing_last_name());
            $payload = array(
                'order_id'       => (string) $order->get_id(),
                'amount'         => (float) $order->get_total(),
                'provider'       => $this->provider !== '' ? $this->provider : null,
                'customer_name'  => $customer_name !== '' ? $customer_name : null,
                'customer_phone' => $order->get_billing_phone() ?: null,
                'success_url'    => $this->get_return_url($order),
                'cancel_url'     => $order->get_cancel_order_url_raw(),
                'callback_url'   => WC()->api_request_url('probaho_pay_webhook'),
                'metadata'       => array(
                    'platform'     => 'woocommerce',
                    'order_number' => $order->get_order_number(),
                ),
            );

            $response = wp_remote_post($this->gateway_url . '/api/v1/sessions', array(
                'timeout' => 20,
                'headers' => array(
                    'Authorization' => 'Bearer ' . $this->secret_key,
                    'Content-Type'  => 'application/json',
                ),
                'body'    => wp_json_encode($payload),
            ));

            if (is_wp_error($response)) {
                wc_add_notice('Payment gateway connection error: ' . $response->get_error_message(), 'error');
                return array('result' => 'failure');
            }

            $code = wp_remote_retrieve_response_code($response);
            $body = json_decode(wp_remote_retrieve_body($response), true);

            if ($code !== 200 || empty($body['checkout_url'])) {
                $msg = $body['statusMessage'] ?? 'Could not create payment session.';
                wc_add_notice('Payment error: ' . esc_html($msg), 'error');
                return array('result' => 'failure');
            }

            if (!empty($body['session']['id'])) {
                $order->update_meta_data('_probaho_session_id', sanitize_text_field($body['session']['id']));
            }
            if (!empty($body['session']['reference_code'])) {
                $order->update_meta_data('_probaho_reference_code', sanitize_text_field($body['session']['reference_code']));
            }

            $order->update_status('pending', 'Awaiting bKash/Nagad payment via Probaho Pay.');
            $order->save();

            return array(
                'result'   => 'success',
                'redirect' => esc_url_raw($body['checkout_url']),
            );
        }

        public function handle_webhook(): void
        {
            $raw_body  = file_get_contents('php://input');
            $signature = isset($_SERVER['HTTP_X_PROBAHO_SIGNATURE'])
                ? sanitize_text_field(wp_unslash($_SERVER['HTTP_X_PROBAHO_SIGNATURE']))
                : '';

            if (empty($this->webhook_secret) || empty($raw_body) || empty($signature)) {
                status_header(401);
                wp_send_json(array('error' => 'Unauthorized webhook request'), 401);
            }

            $expected_sig = hash_hmac('sha256', $raw_body, $this->webhook_secret);
            if (!hash_equals($expected_sig, $signature)) {
                status_header(401);
                wp_send_json(array('error' => 'Invalid HMAC signature'), 401);
            }

            $payload = json_decode($raw_body, true);
            if (!is_array($payload) || ($payload['event'] ?? '') !== 'payment.completed') {
                wp_send_json(array('ignored' => true), 200);
            }

            $data        = $payload['data'] ?? array();
            $order_id    = absint($data['order_id'] ?? 0);
            $status      = (string) ($data['status'] ?? '');
            $trx_id      = sanitize_text_field((string) ($data['trx_id'] ?? ''));
            $provider    = strtoupper(sanitize_text_field((string) ($data['provider'] ?? '')));
            $paid_amount = (float) ($data['paid_amount'] ?? 0);
            $sender      = sanitize_text_field((string) ($data['sender_phone'] ?? ''));

            $order = wc_get_order($order_id);
            if (!$order) {
                wp_send_json(array('error' => 'Order not found'), 404);
            }

            // Idempotency guard: do not re-process already paid orders
            if ($order->is_paid()) {
                wp_send_json(array('received' => true, 'already_paid' => true), 200);
            }

            if ($status !== 'COMPLETED' || $paid_amount < (float) $order->get_total()) {
                $order->add_order_note(sprintf(
                    'Probaho Pay verification failed or underpaid. Received: %s BDT (Expected: %s BDT), TrxID: %s',
                    $paid_amount,
                    $order->get_total(),
                    $trx_id
                ));
                wp_send_json(array('error' => 'Amount or status mismatch'), 400);
            }

            $order->payment_complete($trx_id);
            $order->add_order_note(sprintf(
                'Probaho Pay payment confirmed via %s. TrxID: %s | Paid: ৳%s | Sender: %s',
                $provider ?: 'MFS',
                $trx_id,
                number_format($paid_amount, 2),
                $sender ?: 'N/A'
            ));
            $order->update_meta_data('_probaho_trx_id', $trx_id);
            $order->update_meta_data('_probaho_provider', $provider);
            $order->save();

            wp_send_json(array('received' => true), 200);
        }
    }
});
