import{n as e}from"./rolldown-runtime-WkwZ5CU-.js";import{A as t,M as n,P as r,n as i,t as a}from"./framework-Ci6ovMBD.js";var o=e(r(),1),s=n(),c=`aihot-render-recovery-release`;function l(e){let n=!1;return async(r,i)=>{console.error(r,i);let a=window.location.href;if(!(t(r)||/^\/admin(?:\/|$)/.test(new URL(a).pathname)||!e||e===`dev`||n)){n=!0;try{let t=window.sessionStorage;if(t.getItem(c)===e)return;let n=await fetch(`/api/health`,{cache:`no-store`,signal:AbortSignal.timeout(5e3)});if(!n.ok)return;let r=await n.json();if(r.ok!==!0||typeof r.release!=`string`||!r.release||r.release===`dev`||r.release===e||window.location.href!==a)return;t.setItem(c,e),window.location.reload()}catch{}finally{n=!1}}}}var u=a(),d=l(document.querySelector(`meta[name="aihot-release"]`)?.getAttribute(`content`)??null);(0,o.startTransition)(()=>{(0,s.hydrateRoot)(document,(0,u.jsx)(o.StrictMode,{children:(0,u.jsx)(i,{})}),{onCaughtError:d})});
/* nav-fix-injected */
// 捕获阶段拦下站内链接点击，阻止客户端路由接管，改整页跳转。
document.addEventListener("click", function (e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  var href = a.getAttribute("href") || "";
  if (!href || href.charAt(0) === "#" || /^(https?:|mailto:|javascript:|tel:)/i.test(href)) return;
  if (a.target && a.target !== "_self") return;
  if (a.hasAttribute("download")) return;
  e.preventDefault();
  e.stopPropagation();
  window.location.assign(a.href);
}, true);
