const origin = 'https://joshu-a.com';
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self'; script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self'"
};

function screen(body, status = 200) {
  return new Response(`<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>販売者情報の開示請求 | 助手A</title><link rel="stylesheet" href="/studio/guide.css"></head>
<body><main class="reading"><section class="lead"><p class="eyebrow">助手A　/　FRAME INDEX</p>
<h1>販売者情報の開示請求</h1>${body}</section>
<p>取得できない場合は <a href="mailto:contact@joshu-a.com">contact@joshu-a.com</a> までご連絡ください。</p>
<p><a href="/studio/legal/">特定商取引法に基づく表記に戻る</a></p></main></body></html>`,
  {status, headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'}});
}

export async function onRequest({request, env}) {
  const url = new URL(request.url);
  if (url.origin !== origin || url.pathname !== '/studio/disclosure' || url.search)
    return new Response(null, {status:404, headers});
  const {TURNSTILE_SITE_KEY: key, TURNSTILE_SECRET: secret, SELLER_NAME, SELLER_ADDRESS, SELLER_PHONE} = env;
  const fields = [SELLER_NAME, SELLER_ADDRESS, SELLER_PHONE];
  if (!/^[a-zA-Z0-9_-]{12,100}$/.test(key || '') || !secret?.trim() ||
      fields.some(s => !s?.trim() || /[\r\n]/.test(s))) {
    return screen('<p>自動受付は現在ご利用いただけません。</p>', 503);
  }
  if (request.method === 'GET') {
    return screen(`<p>購入前でも無料です。販売業者の氏名・住所・電話番号を記載したテキストファイルを、確認が済み次第この端末に保存します。メールアドレスの入力は不要です。</p>
<p>不正な自動取得を防ぐため、Cloudflare Turnstile を使用します。<a href="/studio/privacy/">プライバシー</a></p>
<form method="post" action="/studio/disclosure">
<div class="cf-turnstile" data-size="flexible" data-sitekey="${key}" data-action="disclosure"></div>
<noscript>確認にはJavaScriptが必要です。下記のメール窓口も利用できます。</noscript>
<button class="button" type="submit" name="intent" value="request">販売者情報を請求して保存</button>
</form><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`);
  }
  if (request.method !== 'POST') return new Response(null, {status:405, headers:{...headers, Allow:'GET, POST'}});
  const retry = '<p>確認できませんでした。<a href="/studio/disclosure">もう一度確認する</a></p>';
  if (request.headers.get('Origin') !== origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      Number(request.headers.get('Content-Length')) > 8192) return screen(retry, 403);
  try {
    const form = await request.formData();
    const token = form.get('cf-turnstile-response');
    if (form.get('intent') !== 'request' || !token || token.length > 2048) return screen(retry, 400);
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', body:new URLSearchParams({secret, response:token}), redirect:'error',
      signal:AbortSignal.timeout(8000)
    });
    if (!result.ok) return screen(retry, 503);
    const proof = await result.json();
    if (proof.success !== true || proof.hostname !== url.hostname || proof.action !== 'disclosure')
      return screen(retry, 403);
  } catch {
    return screen(retry, 503);
  }
  // Only the verified, explicit request receives the attachment. Never log its contents.
  const text = ['助手A　Frame Index　特定商取引法に基づく販売者情報',
    '販売業者の氏名　' + SELLER_NAME, '住所　' + SELLER_ADDRESS, '電話番号　' + SELLER_PHONE,
    'お問い合わせ　contact@joshu-a.com', origin + '/studio/legal/', ''].join('\r\n');
  return new Response('\uFEFF' + text, {headers:{...headers, 'Content-Type':'text/plain; charset=utf-8',
    'Content-Disposition':'attachment; filename="seller-information.txt"'}});
}
