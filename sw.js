/* 炭火烧烤 · 点单记账 Service Worker
   缓存策略：首页网络优先（保证拿到最新代码），其余静态资源缓存优先 + 后台填充
   版本 v4：升级缓存桶，激活时自动清除旧版缓存，确保安装版拿到最新页面
   注意：跨域请求（云端数据库 REST 接口）一律不拦截、不缓存，直接走网络 */
var CACHE='bbq-stall-v11';
var PRECACHE=[
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon-180.png'
];

self.addEventListener('install',function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return c.addAll(PRECACHE);
    }).then(function(){
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate',function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
    }).then(function(){
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET'){return;}
  var url=new URL(req.url);
  if(url.origin!==self.location.origin){
    /* 跨域请求（云端数据库 REST 接口等）直接放行，绝不缓存：
       一旦缓存，同步就永远读到第一次的旧数据 */
    return;
  }
  if(url.pathname.endsWith('/index.html')||url.pathname==='/'||url.pathname.endsWith('/')){
    /* 首页：网络优先，离线时回退缓存 */
    e.respondWith(
      fetch(req).then(function(res){
        var copy=res.clone();
        caches.open(CACHE).then(function(c){c.put(req,copy);});
        return res;
      }).catch(function(){
        return caches.match(req).then(function(hit){return hit||caches.match('./index.html');});
      })
    );
    return;
  }
  /* 其余同源静态资源：缓存优先 + 后台填充 */
  e.respondWith(
    caches.match(req).then(function(hit){
      if(hit){return hit;}
      return fetch(req).then(function(res){
        var copy=res.clone();
        caches.open(CACHE).then(function(c){c.put(req,copy);});
        return res;
      });
    })
  );
});
