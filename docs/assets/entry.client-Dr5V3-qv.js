import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{A as t,M as n,P as r,n as i,t as a}from"./framework-Ci6ovMBD.js";var o=e(r(),1),s=n(),c=`aihot-render-recovery-release`;function l(e){let n=!1;return async(r,i)=>{console.error(r,i);let a=window.location.href;if(!(t(r)||/^\/admin(?:\/|$)/.test(new URL(a).pathname)||!e||e===`dev`||n)){n=!0;try{let t=window.sessionStorage;if(t.getItem(c)===e)return;let n=await fetch(`/api/health`,{cache:`no-store`,signal:AbortSignal.timeout(5e3)});if(!n.ok)return;let r=await n.json();if(r.ok!==!0||typeof r.release!=`string`||!r.release||r.release===`dev`||r.release===e||window.location.href!==a)return;t.setItem(c,e),window.location.reload()}catch{}finally{n=!1}}}}var u=a(),d=l(document.querySelector(`meta[name="aihot-release"]`)?.getAttribute(`content`)??null);(0,o.startTransition)(()=>{(0,s.hydrateRoot)(document,(0,u.jsx)(o.StrictMode,{children:(0,u.jsx)(i,{})}),{onCaughtError:d})});
/* nav-unified-start */
(function () {
  var PREFIX = "/dramahot";
  var FILTERS = {"buzz?board=hot&kind=real":"buzz/board-hot-real","buzz?board=hot&kind=ai":"buzz/board-hot-ai","buzz?board=hot&kind=comic":"buzz/board-hot-comic","buzz?board=new&kind=real":"buzz/board-new-real","buzz?board=new&kind=ai":"buzz/board-new-ai","buzz?board=new&kind=comic":"buzz/board-new-comic","buzz?board=hot-search&kind=real":"buzz/board-hot-search-real","buzz?board=hot-search&kind=ai":"buzz/board-hot-search-ai","buzz?board=hot-search&kind=comic":"buzz/board-hot-search-comic","buzz?board=must-watch&kind=real":"buzz/board-must-watch-real","buzz?board=must-watch&kind=ai":"buzz/board-must-watch-ai","buzz?board=must-watch&kind=comic":"buzz/board-must-watch-comic","buzz?board=followed&kind=real":"buzz/board-followed-real","buzz?board=followed&kind=ai":"buzz/board-followed-ai","buzz?board=followed&kind=comic":"buzz/board-followed-comic","?channel=firstParty":"category/first-party","?category=industry":"category/industry","?category=platform":"category/platform","?category=models":"category/models","?category=hits":"category/hits","?category=breakdown":"category/breakdown","?category=craft":"category/craft"};

  function isExternal(h) {
    return !h || h.charAt(0) === "#" || /^(https?:|mailto:|javascript:|tel:)/i.test(h);
  }

  function shouldSkip(e, a) {
    return e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
      || (a.target && a.target !== "_self") || a.hasAttribute("download");
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || shouldSkip(e, a)) return;
    if (isExternal(a.getAttribute("href") || "")) return;

    // 解析成站内路径 + 查询串
    var abs = a.href.replace(/^https?:\/\/[^/]+/, "");
    var q = abs.indexOf("?");
    var pathPart = (q < 0 ? abs : abs.slice(0, q)).replace(PREFIX, "").replace(/^\/+|\/+$/g, "");
    var qs = q < 0 ? "" : abs.slice(q + 1);

    // B. 筛选类 → 跳到导出的静态筛选页
    if (qs) {
      var key = (pathPart === "buzz" ? "buzz?" : "?") + qs;
      var target = FILTERS[key];
      if (target) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.location.assign(PREFIX + "/" + target + "/");
        return;
      }
    }

    // A. 其余站内链接 → 整页跳转（不走客户端路由）
    e.preventDefault();
    e.stopImmediatePropagation();
    window.location.assign(a.href);
  }, true);
})();
/* nav-unified-end */
