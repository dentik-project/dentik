<?php
/**
 * Plugin Name: DENTIK Connect
 * Description: اتصال سایت به DENTIK: گفتگوی آنلاین (پاسخ از داخل DENTIK)، فرم مشاوره [dentik_consult] و شمارش بازدید صفحه‌ها. لیدها مستقیم در فرصت‌های DENTIK ثبت می‌شوند.
 * Version: 1.0.0
 * Author: DENTIK
 * Text Domain: dentik-connect
 */
if (!defined('ABSPATH')) exit;

// تنظیمات › DENTIK: آدرس DENTIK و کلید سایت (از DENTIK › سایت › نصب و تنظیمات)
add_action('admin_menu', function () {
    add_options_page('DENTIK', 'DENTIK', 'manage_options', 'dentik-connect', 'dentik_connect_settings_page');
});
add_action('admin_init', function () {
    register_setting('dentik_connect', 'dentik_connect_url', ['sanitize_callback' => 'esc_url_raw', 'default' => 'https://dentik.ir/']);
    register_setting('dentik_connect', 'dentik_connect_key', ['sanitize_callback' => 'sanitize_text_field', 'default' => '']);
    register_setting('dentik_connect', 'dentik_connect_chat', ['sanitize_callback' => 'absint', 'default' => 1]);
});
function dentik_connect_settings_page() { ?>
    <div class="wrap" dir="rtl">
        <h1>DENTIK Connect</h1>
        <p>کلید سایت و دامنه را در DENTIK › سایت › نصب و تنظیمات بسازید؛ دامنهٔ همین سایت را آنجا در «دامنه‌های سایت» وارد کنید.</p>
        <form method="post" action="options.php">
            <?php settings_fields('dentik_connect'); ?>
            <table class="form-table">
                <tr><th>آدرس DENTIK</th><td><input type="url" name="dentik_connect_url" value="<?php echo esc_attr(get_option('dentik_connect_url', 'https://dentik.ir/')); ?>" class="regular-text" dir="ltr"/></td></tr>
                <tr><th>کلید سایت</th><td><input type="text" name="dentik_connect_key" value="<?php echo esc_attr(get_option('dentik_connect_key', '')); ?>" class="regular-text" dir="ltr"/></td></tr>
                <tr><th>گفتگوی آنلاین</th><td><label><input type="checkbox" name="dentik_connect_chat" value="1" <?php checked(get_option('dentik_connect_chat', 1), 1); ?>/> نمایش ویجت گفتگو در همهٔ صفحه‌ها</label></td></tr>
            </table>
            <?php submit_button(); ?>
        </form>
        <p>فرم مشاوره: کد کوتاه <code>[dentik_consult]</code> را در هر برگه یا نوشته بگذارید.</p>
    </div>
<?php }

// اسکریپت DENTIK در همهٔ صفحه‌های سایت (نه در پیشخوان)
add_action('wp_enqueue_scripts', function () {
    $key = get_option('dentik_connect_key', ''); if ($key === '') return;
    $url = trailingslashit(get_option('dentik_connect_url', 'https://dentik.ir/'));
    wp_enqueue_script('dentik-site', $url . 'site.js', [], '1.0.0', ['in_footer' => true, 'strategy' => 'defer']);
});
add_filter('script_loader_tag', function ($tag, $handle) {
    if ($handle !== 'dentik-site') return $tag;
    $attrs = ' data-key="' . esc_attr(get_option('dentik_connect_key', '')) . '"' . (get_option('dentik_connect_chat', 1) ? '' : ' data-chat="off"');
    return str_replace(' src=', $attrs . ' src=', $tag);
}, 10, 2);

// [dentik_consult] — فرم مشاوره (نام و نام خانوادگی، تلفن همراه، کالای مورد نظر)
add_shortcode('dentik_consult', function () { return '<div class="dentik-consult"></div>'; });
