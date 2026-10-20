<?php
/**
 * Plugin Name: DENTIK Connect
 * Description: اتصال سایت به DENTIK: گفتگوی آنلاین (پاسخ از داخل DENTIK)، همهٔ فرم‌هایی که در فرم‌ساز DENTIK می‌سازید (کد کوتاه [dentik_form id="…"]) و شمارش بازدید صفحه‌ها. فقط «توکن سایت» لازم است.
 * Version: 1.5.0
 * Author: DENTIK
 * Text Domain: dentik-connect
 */
if (!defined('ABSPATH')) exit;

// تنظیمات را می‌شود بدون صفحهٔ تنظیمات هم داد: در wp-config.php
//   define('DENTIK_KEY', 'توکن سایت');   // آدرس دنتیک پیش‌فرض https://dentik.ir/ است؛ فقط اگر جای دیگری است: define('DENTIK_URL', 'https://…/');
function dentik_opt($name, $default = '') {
    static $map = ['dentik_connect_url' => 'DENTIK_URL', 'dentik_connect_key' => 'DENTIK_KEY', 'dentik_connect_token' => 'DENTIK_TOKEN', 'dentik_connect_chat' => 'DENTIK_CHAT'];
    if (isset($map[$name]) && defined($map[$name])) return constant($map[$name]);
    return get_option($name, $default);
}

// تنظیمات › DENTIK: فقط «توکن سایت» (از DENTIK › تنظیمات › ارتباطات › سایت)
add_action('admin_menu', function () {
    // هم منوی اصلی پیشخوان (آیکون پیام‌ها) و هم زیر «تنظیمات»؛ برای کاربرانی که یکی را پیدا نمی‌کنند
    add_menu_page('DENTIK', 'DENTIK', 'manage_options', 'dentik-connect', 'dentik_connect_settings_page', 'dashicons-format-chat', 58);
    add_options_page('DENTIK', 'DENTIK', 'manage_options', 'dentik-connect', 'dentik_connect_settings_page');
});
// لینک «تنظیمات» کنار نام افزونه در فهرست افزونه‌ها
add_filter('plugin_action_links_' . plugin_basename(__FILE__), function ($l) {
    array_unshift($l, '<a href="' . esc_url(admin_url('admin.php?page=dentik-connect')) . '">تنظیمات</a>'); return $l;
});
// تا وقتی کلید سایت وارد نشده، در پیشخوان یادآوری می‌شود
add_action('admin_notices', function () {
    if (!current_user_can('manage_options') || dentik_opt('dentik_connect_key', '') !== '') return;
    echo '<div class="notice notice-warning"><p>DENTIK Connect فعال است ولی هنوز وصل نشده. <a href="' . esc_url(admin_url('admin.php?page=dentik-connect')) . '">توکن سایت را وارد کنید</a>.</p></div>';
});
add_action('admin_init', function () {
    register_setting('dentik_connect', 'dentik_connect_url', ['sanitize_callback' => 'esc_url_raw', 'default' => 'https://dentik.ir/']);
    register_setting('dentik_connect', 'dentik_connect_key', ['sanitize_callback' => 'sanitize_text_field', 'default' => '']);
    register_setting('dentik_connect', 'dentik_connect_chat', ['sanitize_callback' => 'absint', 'default' => 1]);
        register_setting('dentik_connect', 'dentik_connect_cf7', ['sanitize_callback' => 'absint', 'default' => 0]);
    register_setting('dentik_connect', 'dentik_connect_css', ['sanitize_callback' => 'wp_strip_all_tags', 'default' => '']);
});
function dentik_connect_settings_page() { ?>
    <div class="wrap" dir="rtl">
        <h1>DENTIK Connect</h1>
        <p>در DENTIK › تنظیمات › ارتباطات › سایت «توکن سایت» را کپی و اینجا بگذارید؛ دامنهٔ همین سایت را هم همان‌جا در «دامنه‌های سایت» وارد کنید. همین کافی است.</p>
        <form method="post" action="options.php">
            <?php settings_fields('dentik_connect'); ?>
            <table class="form-table">
                <tr><th>توکن سایت</th><td><input type="text" name="dentik_connect_key" value="<?php echo esc_attr(dentik_opt('dentik_connect_key', '')); ?>" class="regular-text" dir="ltr" style="font-size:15px;padding:6px 8px"/></td></tr>
                <tr><th>گفتگوی آنلاین</th><td><label><input type="checkbox" name="dentik_connect_chat" value="1" <?php checked(dentik_opt('dentik_connect_chat', 1), 1); ?>/> نمایش ویجت گفتگو در همهٔ صفحه‌ها</label></td></tr>
                <tr><th>Contact Form 7</th><td><label><input type="checkbox" name="dentik_connect_cf7" value="1" <?php checked(dentik_opt('dentik_connect_cf7', 0), 1); ?>/> هر فرم CF7 که ارسال شود (نام و تلفن همراه آن) در DENTIK فرصت می‌سازد</label></td></tr>
                <tr><th>CSS فرم‌ها</th><td><textarea name="dentik_connect_css" rows="4" class="large-text code" dir="ltr" placeholder=".dk-form button{background:#0a7;color:#fff}"><?php echo esc_textarea(dentik_opt('dentik_connect_css', '')); ?></textarea></td></tr>
                <tr><th>پیشرفته</th><td><details><summary>آدرس DENTIK</summary><input type="url" name="dentik_connect_url" value="<?php echo esc_attr(dentik_opt('dentik_connect_url', 'https://dentik.ir/')); ?>" class="regular-text" dir="ltr"/><p class="description">پیش‌فرض https://dentik.ir/ است؛ دست نزنید مگر آدرس دنتیک شما فرق کند.</p></details></td></tr>
            </table>
            <?php submit_button(); ?>
        </form>
        <?php $last = get_option('dentik_connect_last'); if ($last): ?>
            <p><b>آخرین ارسال فرم به DENTIK:</b> <?php echo esc_html(date_i18n('Y/m/d H:i', $last['t'])); ?> — <?php echo $last['ok'] ? '<span style="color:#2e7d46">موفق</span>' : '<span style="color:#b03a2e">ناموفق: ' . esc_html($last['msg']) . '</span>'; ?></p>
        <?php endif; ?>
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" style="margin:10px 0"><input type="hidden" name="action" value="dentik_test"/><?php wp_nonce_field('dentik_test'); ?><button class="button">تست اتصال به DENTIK</button></form>
        <?php if ($t = get_transient('dentik_test_result')): delete_transient('dentik_test_result'); ?><div class="notice notice-info inline"><p style="white-space:pre-line"><?php echo esc_html($t); ?></p></div><?php endif; ?>
        <?php dentik_forms_panel(); ?>
    </div>
<?php }


// فهرست فرم‌های ساخته‌شده در DENTIK › تنظیمات › ارتباطات › فرم‌ساز (از دنتیک خوانده می‌شود) با کد کوتاه آمادهٔ کپی
function dentik_forms_list($refresh = false) {
    $key = dentik_opt('dentik_connect_key', ''); if ($key === '') return [];
    $c = get_transient('dentik_forms_cache'); if (!$refresh && is_array($c)) return $c;
    $res = wp_remote_get(trailingslashit(dentik_opt('dentik_connect_url', 'https://dentik.ir/')) . 'site.php?action=forms_list&k=' . rawurlencode($key), ['timeout' => 12, 'headers' => ['Origin' => dentik_site_origin()]]);
    if (is_wp_error($res)) return new WP_Error('dk_forms', $res->get_error_message());
    $j = json_decode(wp_remote_retrieve_body($res), true);
    if (!is_array($j) || !isset($j['forms'])) return new WP_Error('dk_forms', is_array($j) && !empty($j['error']) ? $j['error'] : 'پاسخ DENTIK قابل خواندن نیست');
    set_transient('dentik_forms_cache', $j['forms'], 10 * MINUTE_IN_SECONDS); return $j['forms'];
}
function dentik_forms_panel() {
    if (dentik_opt('dentik_connect_key', '') === '') return;
    $f = dentik_forms_list(isset($_GET['dk_refresh'])); ?>
    <h2>فرم‌های DENTIK <a class="button button-small" href="<?php echo esc_url(add_query_arg('dk_refresh', 1, admin_url('admin.php?page=dentik-connect'))); ?>">تازه‌سازی</a></h2>
    <?php if (is_wp_error($f)): ?><p style="color:#b03a2e">خواندن فرم‌ها ممکن نشد: <?php echo esc_html($f->get_error_message()); ?></p>
    <?php elseif (!$f): ?><p>هنوز فرمی در DENTIK › تنظیمات › ارتباطات › فرم‌ساز ساخته نشده.</p>
    <?php else: ?><table class="widefat striped" style="max-width:720px"><thead><tr><th>فرم</th><th>کد کوتاه (در هر برگه یا نوشته بگذارید)</th></tr></thead><tbody>
        <?php foreach ($f as $x): $sc = '[dentik_form id="' . $x['code'] . '"]'; ?>
            <tr><td><?php echo esc_html($x['name']); ?></td><td><input readonly dir="ltr" value="<?php echo esc_attr($sc); ?>" onclick="this.select()" style="width:70%"/> <button type="button" class="button" onclick="var i=this.previousElementSibling;i.select();navigator.clipboard&&navigator.clipboard.writeText(i.value);this.textContent='کپی شد'">کپی</button></td></tr>
        <?php endforeach; ?></tbody></table>
        <p class="description">هر فرم همان لحظه برای همهٔ سایت‌های متصل کار می‌کند؛ نتیجه‌ها (و فرصت‌ها) در DENTIK ثبت می‌شوند و ظاهر فرم را در همان فرم‌ساز تنظیم می‌کنید.</p>
    <?php endif;
}

// اسکریپت DENTIK در همهٔ صفحه‌های سایت (نه در پیشخوان)
add_action('wp_enqueue_scripts', function () {
    $key = dentik_opt('dentik_connect_key', ''); if ($key === '') return;
    $url = trailingslashit(dentik_opt('dentik_connect_url', 'https://dentik.ir/'));
    wp_enqueue_script('dentik-site', $url . 'site.php?action=js', [], '1.5.0', ['in_footer' => true, 'strategy' => 'defer']);
});
add_filter('script_loader_tag', function ($tag, $handle) {
    if ($handle !== 'dentik-site') return $tag;
    $attrs = ' data-key="' . esc_attr(dentik_opt('dentik_connect_key', '')) . '"' . (dentik_opt('dentik_connect_chat', 1) ? '' : ' data-chat="off"');
    return str_replace(' src=', $attrs . ' src=', $tag);
}, 10, 2);

// [dentik_form id="کد"] — فرمی که در DENTIK › ارتباطات › فرم‌ساز ساخته‌اید؛ همان صفحهٔ فرم دنتیک با iframe (ارتفاع خودکار) نمایش داده می‌شود
add_shortcode('dentik_form', function ($a) {
    $a = shortcode_atts(['id' => '', 'height' => '380'], $a); $id = preg_replace('/[^a-zA-Z0-9]/', '', (string)$a['id']); if ($id === '') return '';
    $src = esc_url(trailingslashit(dentik_opt('dentik_connect_url', 'https://dentik.ir/')) . 'form.php?c=' . $id . '&e=1'); $fid = 'dkf-' . $id . '-' . wp_rand(100, 999);
    return '<iframe src="' . $src . '" id="' . esc_attr($fid) . '" style="width:100%;border:0;min-height:' . (int)$a['height'] . 'px" loading="lazy" title="form"></iframe>'
        . '<script>window.addEventListener("message",function(e){var d=e.data;if(d&&d.dentikForm==="height"&&d.code==="' . esc_js($id) . '"){var f=document.getElementById("' . esc_js($fid) . '");if(f)f.style.height=d.h+"px";}});</script>';
});

// ---- ارسال فرصت به DENTIK (سرور به سرور؛ توکن هرگز به مرورگر نمی‌رسد) ----
function dentik_site_origin() { $p = wp_parse_url(home_url()); return ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? ''); }
function dentik_remember($ok, $code, $msg) { update_option('dentik_connect_last', ['t' => time(), 'ok' => $ok, 'code' => $code, 'msg' => $msg], false); }
function dentik_send_lead($name, $mobile, $page = '', $product = '', $source = '', $note = '') {
    $base = trailingslashit(dentik_opt('dentik_connect_url', 'https://dentik.ir/')); $key = dentik_opt('dentik_connect_key', '');
    if ($key === '') { dentik_remember(false, 0, 'توکن سایت وارد نشده است'); return new WP_Error('dk_cfg', 'تنظیمات DENTIK کامل نیست'); }
    // سرور به سرور با توکن سایت و دامنهٔ همین سایت (باید در «دامنه‌های سایت» DENTIK باشد)
    $res = wp_remote_post($base . 'site.php?action=form&k=' . rawurlencode($key), ['timeout' => 15, 'headers' => ['Content-Type' => 'text/plain', 'Origin' => dentik_site_origin()],
        'body' => wp_json_encode(['kind' => 'consult', 'name' => $name, 'mobile' => $mobile, 'product' => $product, 'page' => trim($page . ' ' . $note . ($source !== '' ? ' ' . $source : ''))])]);
    if (is_wp_error($res)) { dentik_remember(false, 0, 'اتصال به DENTIK برقرار نشد: ' . $res->get_error_message()); return $res; }
    $code = wp_remote_retrieve_response_code($res); $j = json_decode(wp_remote_retrieve_body($res), true);
    if ($code >= 300) { $m = is_array($j) && !empty($j['error']) ? $j['error'] : 'خطا در ارتباط با DENTIK'; dentik_remember(false, $code, $m); return new WP_Error('dk_http', $m); }
    dentik_remember(true, $code, 'ثبت شد'); return true;
}

// [dentik_consult] — فرم مشاوره (نام و شماره). رنگ و فونت را از قالب سایت می‌گیرد؛ عنوان صفحه همراه فرم به DENTIK می‌رود.
add_shortcode('dentik_consult', function ($a) {
    $a = shortcode_atts(['title' => '', 'button' => 'ثبت درخواست مشاوره', 'product' => '', 'done' => 'درخواست شما ثبت شد؛ به‌زودی تماس می‌گیریم.', 'name' => 'نام و نام خانوادگی', 'mobile' => 'شمارهٔ موبایل'], $a);
    static $n = 0; $n++; $id = 'dkf' . $n;
    $css = dentik_opt('dentik_connect_css', '');
    ob_start(); ?>
    <?php if ($n === 1): ?><style>
    .dk-form{display:flex;flex-direction:column;gap:10px;max-width:420px;font:inherit;color:inherit;direction:rtl}
    .dk-form h3{margin:0 0 4px;font:inherit;font-weight:700}
    .dk-form input[type=text],.dk-form input[type=tel]{width:100%;box-sizing:border-box;padding:11px 12px;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-color:rgba(128,128,128,.45);border-radius:8px}
    .dk-form input:focus{outline:none;border-color:currentColor}
    .dk-form button{padding:11px 14px;font:inherit;font-weight:700;cursor:pointer}
    .dk-form button:disabled{opacity:.6;cursor:default}
    .dk-form .dk-hp{position:absolute;opacity:0;height:0;width:0;padding:0;border:0;overflow:hidden;pointer-events:none}
    .dk-form .dk-msg{min-height:1.2em;font-size:.92em}
    <?php echo $css; ?>
    </style><?php endif; ?>
    <form class="dk-form" id="<?php echo esc_attr($id); ?>" novalidate>
        <?php if ($a['title'] !== ''): ?><h3><?php echo esc_html($a['title']); ?></h3><?php endif; ?>
        <input type="text" name="name" placeholder="<?php echo esc_attr($a['name']); ?>" autocomplete="name" required/>
        <input type="tel" name="mobile" placeholder="<?php echo esc_attr($a['mobile']); ?>" autocomplete="tel" inputmode="numeric" dir="rtl" required/>
        <input type="text" name="website" class="dk-hp" tabindex="-1" autocomplete="off" aria-hidden="true"/>
        <button type="submit" class="button wp-element-button"><?php echo esc_html($a['button']); ?></button>
        <div class="dk-msg" role="status"></div>
    </form>
    <script>
    (function(){ var f = document.getElementById(<?php echo wp_json_encode($id); ?>); if(!f) return; var t0 = Date.now(), msg = f.querySelector('.dk-msg'), btn = f.querySelector('button');
      f.addEventListener('submit', function(e){ e.preventDefault();
        var fd = new FormData(f); fd.append('action', 'dentik_consult'); fd.append('page', document.title); fd.append('url', location.href); fd.append('product', <?php echo wp_json_encode($a['product']); ?>); fd.append('done', <?php echo wp_json_encode($a['done']); ?>); fd.append('elapsed', Date.now() - t0);
        btn.disabled = true; msg.textContent = '';
        fetch(<?php echo wp_json_encode(admin_url('admin-ajax.php')); ?>, { method:'POST', body:fd, credentials:'same-origin' }).then(function(r){ return r.json(); }).then(function(j){
          if(j && j.success){ msg.textContent = j.data; f.querySelector('[name=name]').value = ''; f.querySelector('[name=mobile]').value = ''; } else { msg.textContent = (j && j.data) || 'ثبت نشد؛ دوباره تلاش کنید.'; btn.disabled = false; }
        }).catch(function(){ msg.textContent = 'ارتباط برقرار نشد؛ دوباره تلاش کنید.'; btn.disabled = false; });
      }); })();
    </script>
    <?php return ob_get_clean();
});
add_action('wp_ajax_dentik_consult', 'dentik_consult_ajax');
add_action('wp_ajax_nopriv_dentik_consult', 'dentik_consult_ajax');
function dentik_consult_ajax() {
    if (!empty($_POST['website']) || (int)($_POST['elapsed'] ?? 0) < 700) wp_send_json_success('ثبت شد.');   // ربات
    $ip = md5($_SERVER['REMOTE_ADDR'] ?? ''); $k = 'dk_rate_' . $ip; $c = (int)get_transient($k);
    if ($c >= 5) wp_send_json_error('تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.');
    set_transient($k, $c + 1, HOUR_IN_SECONDS);
    $name = sanitize_text_field(wp_unslash($_POST['name'] ?? '')); $mobile = sanitize_text_field(wp_unslash($_POST['mobile'] ?? ''));
    if (mb_strlen($name) < 2) wp_send_json_error('نام را وارد کنید.');
    if (!preg_match('/^(\+98|0098|98|0)?9[0-9۰-۹٠-٩]{9}$/u', strtr($mobile, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9']))) wp_send_json_error('شمارهٔ موبایل را درست وارد کنید.');
    $page = sanitize_text_field(wp_unslash($_POST['page'] ?? '')); $url = esc_url_raw(wp_unslash($_POST['url'] ?? ''));
    $r = dentik_send_lead($name, $mobile, $page, sanitize_text_field(wp_unslash($_POST['product'] ?? '')), '', $url);
    if (is_wp_error($r)) wp_send_json_error(current_user_can('manage_options') ? 'خطای ارسال به DENTIK (فقط مدیر این را می‌بیند): ' . $r->get_error_message() : 'ثبت نشد؛ دوباره تلاش کنید.');
    wp_send_json_success(sanitize_text_field(wp_unslash($_POST['done'] ?? '')) ?: 'درخواست شما ثبت شد.');
}

// Contact Form 7 (اختیاری): فیلد نام و تلفن همراه را پیدا می‌کند و فرصت می‌سازد
add_action('wpcf7_mail_sent', function ($form) {
    if (!dentik_opt('dentik_connect_cf7', 0) || !class_exists('WPCF7_Submission')) return;
    $sub = WPCF7_Submission::get_instance(); if (!$sub) return; $d = $sub->get_posted_data(); $name = $mobile = '';
    foreach ($d as $k => $v) { $v = is_array($v) ? implode(' ', $v) : (string)$v;
        if (!$mobile && preg_match('/phone|mobile|tel|mob|شماره|موبایل|تلفن/i', $k)) $mobile = $v;
        elseif (!$name && preg_match('/name|نام/i', $k)) $name = $v; }
    if ($mobile === '') return;
    dentik_send_lead(sanitize_text_field($name), sanitize_text_field($mobile), get_the_title(url_to_postid($sub->get_meta('url'))) ?: $form->title(), '', '', esc_url_raw((string)$sub->get_meta('url')));
});

// تست اتصال: از سرور وردپرس به DENTIK پیام می‌دهد که چه چیزی درست یا غلط است (روشن بودن اتصال، کلید، دامنه، توکن)
add_action('admin_post_dentik_test', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('dentik_test')) wp_die('دسترسی ندارید');
    $base = trailingslashit(dentik_opt('dentik_connect_url', 'https://dentik.ir/')); $key = dentik_opt('dentik_connect_key', ''); $tok = '';
    $res = wp_remote_get($base . 'site.php?action=ping&k=' . rawurlencode($key) . '&t=' . rawurlencode($tok), ['timeout' => 15, 'headers' => ['Origin' => dentik_site_origin()]]);
    if (is_wp_error($res)) $msg = '✗ به آدرس DENTIK وصل نشد: ' . $res->get_error_message() . "\nآدرس DENTIK را بررسی کنید (با https و به‌صورت کامل).";
    else { $j = json_decode(wp_remote_retrieve_body($res), true);
        if (!is_array($j)) $msg = '✗ پاسخ DENTIK قابل خواندن نیست (کد ' . wp_remote_retrieve_response_code($res) . '). آدرس DENTIK درست است؟';
        else { $ok = fn($b) => $b ? '✓' : '✗';
            $msg = $ok($j['enabled']) . ' اتصال سایت در DENTIK روشن است' . "\n" . $ok($j['keyOk']) . ' توکن سایت درست است' . "\n" . $ok($j['originAllowed']) . ' دامنهٔ این سایت (' . dentik_site_origin() . ') در «دامنه‌های سایت» DENTIK هست'
; } }
    set_transient('dentik_test_result', $msg, 120);
    wp_safe_redirect(admin_url('admin.php?page=dentik-connect')); exit;
});
