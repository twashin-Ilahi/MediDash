self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>MediDash</title><body><main><h1>MediDash</h1><p>Reconnect to continue.</p><p lang="bn">চালিয়ে যেতে ইন্টারনেটে সংযোগ করুন।</p><a href="/">Try again / আবার চেষ্টা করুন</a></main></body></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
