(function(){"use strict";const N={videoQuality:"hd",imageQuality:"hd",carouselOutput:"stitched"},ht=["facebook.com","fbcdn.net","fbsbx.com","cdninstagram.com","instagram.com"],mt=/^\d{1,3}(?:\.\d{1,3}){3}$/;function Y(t){if(typeof t!="string"||t.length===0||t.length>4096)return!1;try{const e=new URL(t);if(e.protocol!=="https:"||e.username||e.password||e.port&&e.port!=="443")return!1;const n=e.hostname.toLowerCase().replace(/\.$/,"");return!n||n.includes(":")||n.startsWith("[")||mt.test(n)?!1:ht.some(r=>n===r||n.endsWith(`.${r}`))}catch{return!1}}const gt=/efg=([^&]+)/,yt=/video_(hd|sd)_url\\{0,2}"\s*:\s*\\{0,2}"((?:\\.|[^"\\])*?)\\{0,2}"/g,bt=/original_image_url\\{0,2}"\s*:\s*\\{0,2}"((?:\\.|[^"\\])*?)\\{0,2}"[\s\S]{0,2500}?resized_image_url\\{0,2}"\s*:\s*\\{0,2}"((?:\\.|[^"\\])*?)\\{0,2}"/g,I=30;function T(){return{hd:{},sd:{},durations:{},imageHd:{},adDates:{},pairsCaptured:0,imagePairsCaptured:0,responseCount:0,ssrPairs:0}}function f(t){return typeof t=="string"&&t.length>0?t:null}function R(t){return t!==null&&typeof t=="object"&&!Array.isArray(t)?t:null}function _t(t){return Array.isArray(t)?t:null}function G(t){if(!t)return null;const e=t.match(gt);if(!e?.[1])return null;let n=e[1];try{n=decodeURIComponent(n)}catch{}const r=[n,n.replace(/-/g,"+").replace(/_/g,"/")];for(const o of r)try{const s=o.padEnd(Math.ceil(o.length/4)*4,"="),i=globalThis.atob(s);let a=i;try{a=decodeURIComponent(Array.from(i).map(l=>`%${l.charCodeAt(0).toString(16).padStart(2,"0")}`).join(""))}catch{}const c=JSON.parse(a),d=R(c);if(d)return d}catch{}return null}function j(t){const n=G(t)?.xpv_asset_id;return typeof n=="string"&&n.length>0?n:typeof n=="number"&&Number.isFinite(n)?String(n):null}function w(t){const n=G(t)?.duration_s;if(typeof n=="number"&&Number.isFinite(n))return n;if(typeof n=="string"){const r=Number(n);if(Number.isFinite(r))return r}return null}function E(t){return t.replace(/\\u([0-9a-fA-F]{4})/g,(e,n)=>String.fromCharCode(Number.parseInt(n,16))).replace(/\\\//g,"/").replace(/\\"/g,'"')}function L(t){try{return new URL(t).pathname}catch{return t}}function K(t){const e=new Set;return t.filter(n=>{const r=`${n.hd??""}|${n.sd??""}`;return e.has(r)?!1:(e.add(r),!0)})}function Z(t){const e=new Set;return t.filter(n=>{const r=L(n.resized);return e.has(r)?!1:(e.add(r),!0)})}function H(t,e,n){if(n>I||t===null||typeof t!="object")return;if(Array.isArray(t)){for(const i of t)H(i,e,n+1);return}const r=t,o=f(r.video_hd_url)??f(r.videoHdUrl),s=f(r.video_sd_url)??f(r.videoSdUrl);(o||s)&&e.push({hd:o,sd:s,durationS:w(o)??w(s)});for(const i of Object.values(r))H(i,e,n+1)}function St(t){const e=[];return H(t,e,0),K(e)}function tt(t){const e=[];for(const o of t.matchAll(yt)){const s=o[1],i=E(o[2]??"");if(!i||s!=="hd"&&s!=="sd")continue;const a=o.index??0;e.push({kind:s,url:i,start:a,end:a+o[0].length,durationS:w(i)})}const n=new Set,r=[];for(const o of e.filter(s=>s.kind==="hd")){let s=null,i=-1,a=Number.POSITIVE_INFINITY;for(let c=0;c<e.length;c+=1){const d=e[c];if(!d||d.kind!=="sd"||n.has(c)||o.durationS!==null&&d.durationS!==null&&Math.abs(o.durationS-d.durationS)>1)continue;const l=d.start>=o.end?d.start-o.end:o.start>=d.end?o.start-d.end:0;if(l>4e3)continue;const m=l+(d.start<o.start?2e3:0);m<a&&(a=m,s=d,i=c)}i>=0&&n.add(i),r.push({hd:o.url,sd:s?.url??null,durationS:o.durationS??s?.durationS??null})}for(let o=0;o<e.length;o+=1){const s=e[o];!s||s.kind!=="sd"||n.has(o)||r.push({hd:null,sd:s.url,durationS:s.durationS})}return K(r)}function $(t,e,n){if(n>I||t===null||typeof t!="object")return;if(Array.isArray(t)){for(const i of t)$(i,e,n+1);return}const r=t,o=f(r.original_image_url),s=f(r.resized_image_url);o&&s&&e.push({original:o,resized:s});for(const i of Object.values(r))$(i,e,n+1)}function wt(t){const e=[];return $(t,e,0),Z(e)}function et(t){const e=[];for(const n of t.matchAll(bt)){const r=E(n[1]??""),o=E(n[2]??"");r&&o&&e.push({original:r,resized:o})}return Z(e)}function _(t){if(typeof t=="number"&&Number.isFinite(t))return t>1e12?Math.round(t):Math.round(t*1e3);if(typeof t=="string"&&t.trim().length>0){if(/^\d+$/.test(t.trim())){const n=Number(t.trim());return n>1e12?n:n*1e3}const e=Date.parse(t);return Number.isFinite(e)?e:null}return null}function F(t,e,n){if(n>I||t===null||typeof t!="object")return;if(Array.isArray(t)){for(const c of t)F(c,e,n+1);return}const r=t,o=r.ad_archive_id,s=_(r.start_date),i=_(r.end_date),a=typeof r.is_active=="boolean"?r.is_active:null;if((typeof o=="string"||typeof o=="number")&&String(o).length>0&&(s!==null||i!==null)){const c=String(o),d=e[c];(!d||d.startMs===null&&s!==null)&&(e[c]={startMs:s,endMs:i,isActive:a})}for(const c of Object.values(r))F(c,e,n+1)}function At(t){const e={};return F(t,e,0),e}function nt(t){const e={},n=/ad_archive_id\\{0,2}"\s*:\s*\\{0,2}"(\d+)\\{0,2}"([\s\S]{0,6000}?)(?=ad_archive_id\\{0,2}"|$)/g;for(const r of t.matchAll(n)){const o=r[1]??"",s=r[2]??"",i=s.match(/start_date\\{0,2}"\s*:\s*(\d+)/),a=s.match(/end_date\\{0,2}"\s*:\s*(\d+)/),c=s.match(/is_active\\{0,2}"\s*:\s*(true|false)/),d=i?.[1]?_(Number(i[1])):null,l=a?.[1]?_(Number(a[1])):null;d===null&&l===null||(e[o]={startMs:d,endMs:l,isActive:c?.[1]?c[1]==="true":null})}return e}function D(t,e){for(const[n,r]of Object.entries(t)){const o=e.adDates[n];(!o||o.startMs===null&&r.startMs!==null)&&(e.adDates[n]=r)}}function U(t,e){for(const n of t){const r=n.hd?j(n.hd):null,o=n.sd?j(n.sd):null;n.hd&&(r&&(e.hd[r]=n.hd),o&&(e.hd[o]=n.hd)),n.sd&&(r&&(e.sd[r]=n.sd),o&&(e.sd[o]=n.sd));const s=n.durationS??w(n.hd)??w(n.sd);s!==null&&(r&&(e.durations[r]=s),o&&(e.durations[o]=s)),e.pairsCaptured+=1}}function z(t,e){for(const n of t){const r=L(n.resized);r&&(e.imageHd[r]||(e.imageHd[r]=n.original),e.imagePairsCaptured+=1)}}function vt(t){const e=f(t.video_hd_url)??f(t.videoHdUrl),n=f(t.video_sd_url)??f(t.videoSdUrl);if(e||n)return{kind:"video",hd:e,sd:n,durationS:w(e)??w(n)};const r=f(t.original_image_url),o=f(t.resized_image_url);return r||o?{kind:"image",hd:r??null,sd:o??r??null,durationS:null}:null}function x(t){const e=_t(t);if(!e)return[];const n=[];for(const r of e.slice(0,40)){const o=R(r);if(!o)continue;const s=vt(o);s&&n.push(s)}return n}function k(t,e){const n=t.get(e.libraryId);if(!n){t.set(e.libraryId,e);return}const r={libraryId:e.libraryId,startMs:e.startMs??n.startMs,endMs:e.endMs??n.endMs,isActive:e.isActive??n.isActive,pageName:e.pageName??n.pageName,format:e.format??n.format,cards:e.cards.length>=n.cards.length?e.cards:n.cards};t.set(e.libraryId,r)}function B(t,e,n){if(n>I||t===null||typeof t!="object")return;if(Array.isArray(t)){for(const s of t)B(s,e,n+1);return}const r=t,o=r.ad_archive_id;if(typeof o=="string"||typeof o=="number"){const s=String(o);if(/^\d{3,25}$/.test(s)){const i=R(r.snapshot)??r;let a=x(i.cards);if(a.length===0&&(a=x(i.videos)),a.length===0&&(a=x(i.images)),a.length>0){const c=f(i.display_format)??f(r.display_format);k(e,{libraryId:s,startMs:_(r.start_date)??_(i.start_date),endMs:_(r.end_date)??_(i.end_date),isActive:typeof r.is_active=="boolean"?r.is_active:typeof i.is_active=="boolean"?i.is_active:null,pageName:f(r.page_name)??f(i.page_name)??f(r.page_name_text),format:c,cards:a})}}}for(const s of Object.values(r))B(s,e,n+1)}function xt(t){const e=new Map;return B(t,e,0),Array.from(e.values())}function rt(t){return t.replace(/&quot;|&#0*34;|&#x0*22;/gi,'"').replace(/&apos;|&#0*39;|&#x0*27;/gi,"'").replace(/&lt;|&#0*60;|&#x0*3c;/gi,"<").replace(/&gt;|&#0*62;|&#x0*3e;/gi,">").replace(/&amp;|&#0*38;|&#x0*26;/gi,"&")}function kt(t){return t.replace(/^\s*(?:for\s*\(\s*;\s*;\s*\)\s*;|while\s*\(\s*1\s*\)\s*;)\s*/,"")}function J(t){const e=kt(t).trim();if(!e)return null;try{return JSON.parse(e)}catch{return null}}function Mt(t){const e=[],n=/<script[^>]*type\s*=\s*["']application\/(?:json|ld\+json)["'][^>]*>([\s\S]*?)<\/script>/gi;for(const r of t.matchAll(n)){const o=rt(r[1]??"").trim();if(!o)continue;const s=J(o);s!==null&&e.push(s)}return e}function Ct(t,e){let n=0,r=!1,o=!1;for(let s=e;s<t.length&&s-e<4e6;s+=1){const i=t[s];if(r){o?o=!1:i==="\\"?o=!0:i==='"'&&(r=!1);continue}if(i==='"'){r=!0;continue}if(i==="[")n+=1;else if(i==="]"&&(n-=1,n===0))return t.slice(e,s+1)}return null}function It(t,e){const n=[`"${e}"`,`\\"${e}\\"`];for(const r of n){const o=t.indexOf(r);if(o<0)continue;let s=o+r.length;const i=Math.min(t.length,s+32);for(;s<i;){const a=t[s];if(a==="[")return s;if(a===":"||a===" "||a==="\\"||a===`
`||a==="\r"||a==="	"){s+=1;continue}break}}return null}function q(t,e){const n=It(t,e);if(n===null)return null;const r=Ct(t,n);if(!r)return null;const o=E(r);try{const s=JSON.parse(o);return Array.isArray(s)?s:null}catch{return null}}function ot(t){const e=new Map,n=/ad_archive_id\\{0,2}"\s*:\s*\\{0,2}"(\d+)\\{0,2}"/g,r=Array.from(t.matchAll(n));for(let o=0;o<r.length;o+=1){const s=r[o];if(!s?.[1]||s.index===void 0)continue;const a=r[o+1]?.index??Math.min(t.length,s.index+8e4),c=t.slice(s.index,a),d=q(c,"cards");let l=x(d);if(l.length===0&&(l=x(q(c,"videos"))),l.length===0&&(l=x(q(c,"images"))),l.length===0)continue;const m=_(Number(c.match(/start_date\\{0,2}"\s*:\s*(\d+)/)?.[1]??"")||null),M=_(Number(c.match(/end_date\\{0,2}"\s*:\s*(\d+)/)?.[1]??"")||null),A=c.match(/is_active\\{0,2}"\s*:\s*(true|false)/)?.[1];k(e,{libraryId:s[1],startMs:m,endMs:M,isActive:A===void 0?null:A==="true",pageName:null,format:c.match(/display_format\\{0,2}"\s*:\s*\\{0,2}"([A-Z_]+)"/)?.[1]??null,cards:l})}return Array.from(e.values())}function Q(t,e){const n=xt(t),r=St(t);r.length>0&&U(r,e);const o=wt(t);return o.length>0&&z(o,e),D(At(t),e),n}function Tt(t,e){let n=[];const r=J(t);if(r!==null)n=Q(r,e);else{const o=tt(t);o.length>0&&U(o,e);const s=et(t);s.length>0&&z(s,e),n=ot(t)}return D(nt(t),e),n}function Et(t){const e=T();e.responseCount=1;const n=Tt(t,e);return{maps:e,structured:n}}function Dt(t){const e=T(),n=new Map,r=rt(t);for(const a of Mt(r))for(const c of Q(a,e))k(n,c);const o=J(r);if(o!==null)for(const a of Q(o,e))k(n,a);for(const a of ot(r))k(n,a);const s=tt(r);s.length>0&&U(s,e);const i=et(r);return i.length>0&&z(i,e),D(nt(r),e),e.ssrPairs=s.length,{maps:e,structured:Array.from(n.values())}}function Ot(t,e){for(const[r,o]of Object.entries(e.maps.hd))t.maps.hd[r]||(t.maps.hd[r]=o);for(const[r,o]of Object.entries(e.maps.sd))t.maps.sd[r]||(t.maps.sd[r]=o);for(const[r,o]of Object.entries(e.maps.durations))t.maps.durations[r]===void 0&&(t.maps.durations[r]=o);for(const[r,o]of Object.entries(e.maps.imageHd))t.maps.imageHd[r]||(t.maps.imageHd[r]=o);D(e.maps.adDates,t.maps),t.maps.pairsCaptured+=e.maps.pairsCaptured,t.maps.imagePairsCaptured+=e.maps.imagePairsCaptured,t.maps.responseCount+=e.maps.responseCount,t.maps.ssrPairs=Math.max(t.maps.ssrPairs,e.maps.ssrPairs);const n=new Map(t.structured.map(r=>[r.libraryId,r]));for(const r of e.structured)k(n,r);t.structured=Array.from(n.values())}function Pt(t){let e=0;const n=r=>r===null?null:Y(r)?r:(e+=1,null);for(const[r,o]of Object.entries(t.maps.hd)){const s=n(o);s?t.maps.hd[r]=s:delete t.maps.hd[r]}for(const[r,o]of Object.entries(t.maps.sd)){const s=n(o);s?t.maps.sd[r]=s:delete t.maps.sd[r]}for(const[r,o]of Object.entries(t.maps.imageHd)){const s=n(o);s?t.maps.imageHd[r]=s:delete t.maps.imageHd[r]}for(const r of t.structured){for(const o of r.cards)o.hd=n(o.hd),o.sd=n(o.sd);r.cards=r.cards.filter(o=>o.hd!==null||o.sd!==null)}return{parsed:t,dropped:e}}function V(t,e,n){return typeof t=="string"&&e.includes(t)?t:n}const Nt=["individual","stitched","both"];function st(t){const e=t&&typeof t=="object"?t:{};return{videoQuality:V(e.videoQuality,["hd","sd"],N.videoQuality),imageQuality:V(e.imageQuality,["hd","sd"],N.imageQuality),carouselOutput:V(e.carouselOutput,Nt,N.carouselOutput)}}const Rt=/Library\s*ID\s*:\s*(\d{3,25})/gi,jt=/[?&]id=(\d{3,25})(?:&|$)/;function it(t){if(t.tagName.toLowerCase()==="video"){const n=t,r=t.querySelector("source");return n.currentSrc||n.src||t.getAttribute("data-src")||r?.src||""}const e=t;return e.currentSrc||e.src||t.getAttribute("data-src")||""}function Lt(t){let e=t;for(let n=0;n<5&&e;n+=1){if(e.getAttribute("aria-hidden")==="true")return!0;e=e.parentElement}return!1}function Ht(t){if(Lt(t)||t.closest('header, [role="banner"], nav, [role="navigation"]'))return!1;if(t.tagName.toLowerCase()==="video")return!!it(t);const e=t;return!(e.naturalWidth<200||e.naturalHeight<200||(e.getAttribute("alt")??"").toLowerCase().includes("profile picture"))}function $t(t,e){try{return`${t}:${new URL(e).pathname}`}catch{return`${t}:${e}`}}// Keep a distinct, rendered containing block for each card. A wrapper with
// display:contents has no box and must not anchor an absolute overlay.
function downloaderCardId(root) {
  let text = root.textContent ?? "";
  if (text.length > 60000) return null;
  // textContent joins neighbours, so an ID followed by "14 Jan" would gain the
  // digits of the date. Separate the text nodes before reading the ID.
  if (/Library\s*ID\s*:\s*\d/i.test(text)) {
    const walker = root.ownerDocument.createTreeWalker(root, 4);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    text = parts.join("\n");
  }
  const textIds = new Set(Array.from(text.matchAll(Rt), match => match[1]));
  if (textIds.size) return textIds.size === 1 ? textIds.values().next().value : null;
  const linkIds = new Set();
  for (const link of root.querySelectorAll('a[href*="/ads/library"]')) {
    const id = (link.getAttribute("href") ?? "").match(jt)?.[1];
    if (id) linkIds.add(id);
  }
  return linkIds.size === 1 ? linkIds.values().next().value : null;
}

function Ft(doc) {
  const checked = new WeakMap();
  const candidates = new Map();
  for (const media of doc.querySelectorAll("video, img")) {
    if (!media.getClientRects().length || media.closest('header, [role="banner"], nav, [role="navigation"]')) continue;
    let root = media.parentElement;
    for (let depth = 0; depth < 20 && root && root !== doc.body && root !== doc.documentElement; depth += 1) {
      if (!checked.has(root)) {
        checked.set(root, root.getClientRects().length ? downloaderCardId(root) : null);
      }
      const id = checked.get(root);
      if (id) {
        candidates.set(root, id);
        break;
      }
      root = root.parentElement;
    }
  }
  const cards = new Map(candidates);
  for (const root of candidates.keys()) {
    for (let ancestor = root.parentElement; ancestor; ancestor = ancestor.parentElement) cards.delete(ancestor);
  }
  return cards;
}

function anchorDownloaderControl(card) {
  const style = card.style;
  const computed = card.ownerDocument.defaultView.getComputedStyle(card);
  const properties = [["isolation", "isolate"]];
  if (computed.position === "static") properties.push(["position", "relative"]);
  // Contain our layer beneath Meta's native sticky search, filters and menus.
  const changed = properties.filter(([property, value]) => computed.getPropertyValue(property) !== value)
    .map(([property, value]) => {
      const previous = style.getPropertyValue(property);
      const priority = style.getPropertyPriority(property);
      style.setProperty(property, value);
      return { property, value, previous, priority };
    });
  return () => {
    for (const { property, value, previous, priority } of changed) {
      if (style.getPropertyValue(property) === value && !style.getPropertyPriority(property)) {
        style.setProperty(property, previous, priority);
      }
    }
  };
}

function zt(t,e){const n=t.ownerDocument,r=[],o=new Set;let s=!1;for(const d of Array.from(t.querySelectorAll("video, img"))){if(!Ht(d))continue;const l=it(d);if(!l)continue;const m=d.tagName.toLowerCase()==="video"?"video":"image";if(m==="video"&&(s=!0),!Y(l))continue;const M=$t(m,l);o.has(M)||(o.add(M),r.push({kind:m,url:l,width:m==="image"?d.naturalWidth||null:d.videoWidth||null,height:m==="image"?d.naturalHeight||null:d.videoHeight||null}))}if(r.length===0&&!s)return null;const i=r[0],a=r.length>1?"carousel":i?i.kind:s?"video":"image",c=t.getBoundingClientRect();return{kind:a,url:i?.url??"https://www.facebook.com/ads/library/",libraryId:e,top:c.top+(n.defaultView?.scrollY??0),cards:r,dateText:(t.innerText||t.textContent||"").slice(0,2e3)}}function Bt(t){try{const e=Array.from(t.querySelectorAll('[role="heading"][aria-level="1"], h1'));for(const o of e){const s=(o.textContent??"").replace(/\s+/g," ").trim();if(s&&!/^ad library$/i.test(s)&&!/^meta ad library$/i.test(s))return s.slice(0,200)}const r=(t.querySelector('a[href*="facebook.com/"] [role="heading"]')?.textContent??"").replace(/\s+/g," ").trim();return r?r.slice(0,200):null}catch{return null}}const downloadControlStyle=`
  :host {
    all: initial;
    color-scheme: light dark;
    --download-surface: #ffffff;
    --download-hover: #e9f0cc;
    --download-border: #787a70;
    --download-text: #191919;
    --download-accent: #374816;
    --download-success: #14623d;
    --download-warning: #80520b;
    --download-danger: #ab2e32;
    --download-mono: ui-monospace, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --download-surface: #232323;
      --download-hover: #3b4527;
      --download-border: #94948a;
      --download-text: #f5f5f3;
      --download-accent: #cfeb52;
      --download-success: #83d9a2;
      --download-warning: #f4c370;
      --download-danger: #ff9595;
    }
  }
  *, *::before, *::after { box-sizing: border-box; }
  button {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid var(--download-border);
    border-radius: 9px;
    background: var(--download-surface);
    color: var(--download-text);
    box-shadow: 0 2px 6px color-mix(in srgb, var(--download-text) 18%, transparent);
    cursor: pointer;
  }
  button:hover { background: var(--download-hover); }
  button:focus-visible { outline: 2px solid var(--download-accent); outline-offset: 2px; }
`,Jt=`${downloadControlStyle}
  .wrap { position: relative; display: flex; flex-direction: row-reverse; gap: 6px; }
  button[hidden] { display: none; }
  .pick {
    display: grid; place-items: center; width: 30px; height: 30px;
    border: 1px solid var(--download-border); border-radius: 9px;
    background: var(--download-surface); cursor: pointer;
  }
  .pick:hover { background: var(--download-hover); }
  .pick:focus-within { outline: 2px solid var(--download-accent); outline-offset: 2px; }
  .pick input { width: 16px; height: 16px; margin: 0; outline: none; accent-color: var(--download-accent); cursor: pointer; }
  button[data-state="done"] { color: var(--download-success); }
  button[data-state="error"] { color: var(--download-danger); }
  button[data-state="partial"] { color: var(--download-warning); }
  button[data-state="busy"], button[data-state="queued"] { color: var(--download-accent); cursor: progress; }
  .icon { display: grid; place-items: center; width: 18px; height: 18px; }
  .icon svg { width: 18px; height: 18px; }
  .spinner::before {
    content: "...";
    display: inline-block;
    font: 13px / 1 var(--download-mono);
    animation: download-ellipsis 1.2s steps(1, end) infinite;
  }
  @keyframes download-ellipsis {
    0% { clip-path: inset(0 66.67% 0 0); }
    33.333% { clip-path: inset(0 33.33% 0 0); }
    66.667% { clip-path: inset(0); }
  }
  @media (prefers-reduced-motion: reduce) { .spinner::before { animation: none; } }
`,qt=`${downloadControlStyle}
  .gear { display: grid; place-items: center; width: 17px; height: 17px; }
  .gear svg { width: 17px; height: 17px; }
  .dock { display: flex; flex-direction: row-reverse; align-items: flex-end; gap: 6px; }
  .bulk {
    display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px;
    max-width: calc(100vw - 90px); min-height: 30px; padding: 3px 4px 3px 10px;
    border: 1px solid var(--download-border); border-radius: 9px;
    background: var(--download-surface); color: var(--download-text);
    font: 12px / 1.4 system-ui, sans-serif;
    box-shadow: 0 2px 6px color-mix(in srgb, var(--download-text) 18%, transparent);
  }
  .bulk[hidden], .bulk [hidden] { display: none; }
  .bulk label { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .bulk input { width: 16px; height: 16px; margin: 0; accent-color: var(--download-accent); cursor: pointer; }
  .bulk button { width: auto; height: 24px; padding: 0 10px; border-radius: 6px; font: 600 12px / 1 system-ui, sans-serif; box-shadow: none; }
  .ring { width: 12px; height: 12px; border: 2px solid var(--download-border); border-top-color: transparent; border-radius: 50%; animation: download-ring .8s linear infinite; }
  @keyframes download-ring { to { transform: rotate(1turn); } }
  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
  .bulk select { height: 24px; padding: 0 4px; border: 1px solid var(--download-border); border-radius: 6px; background: var(--download-surface); color: inherit; font: inherit; cursor: pointer; }
  .bulk select:focus-visible { outline: 2px solid var(--download-accent); outline-offset: 2px; }
  .bulk button:disabled { opacity: .5; cursor: default; }
`,Qt='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19h14"/></svg>',copyIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>',Vt='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',Xt='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5 3.5 19h17z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none"/></svg>',Wt='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h6"/><path d="M14 7h6"/><circle cx="12" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="8" cy="17" r="2"/></svg>';function at(t){const e=t.querySelector("button");if(!e)throw new Error("Inline button failed to render");return e}function Yt(t){return t==="done"?Vt:t==="error"||t==="partial"?Xt:Qt}
function Gt(doc, actions) {
  const view = doc.defaultView;
  const mounted = new Map();
  let settingsHost;
  let settingsButton;
  let timer;
  let stopped = false;
  // Library ID -> { payload, videos, rank }. The payload snapshot keeps an ad
  // downloadable after Meta removes or recycles its card.
  const selected = new Map();
  let ranks = new Map();
  let search = searchKey();
  let bulk;
  let loading = null;
  let sending = false;
  let notice = null;

  // Identifies the brand, keyword and filters. Opening one ad only changes "id".
  function searchKey() {
    const params = new URLSearchParams(view.location.search);
    params.delete("id");
    params.sort();
    return params.toString();
  }

  function select(card, libraryId) {
    selected.set(libraryId, { payload: actions.buildPayload(card, libraryId, true), videos: actions.countVideos(card, libraryId), rank: ranks.get(libraryId) ?? null });
  }

  // Meta's own figure is rounded, for example "~400 results".
  function reportedTotal() {
    for (const heading of doc.querySelectorAll('[role="heading"], h1, h2, h3')) {
      const match = (heading.textContent ?? "").trim().match(/^([~≈]?)\s*(\d[\d,.\s]*)\s+results?$/i);
      if (match) return { count: Number(match[2].replace(/\D/g, "")), text: match[1] + match[2].trim() };
    }
    return null;
  }

  // Ad Library adds ads only while its page scrolls, so Select all scrolls to the
  // end and selects each ad once. Ads unticked during the run stay unticked.
  async function loadAll() {
    const run = loading = { stop: false };
    const scroller = doc.scrollingElement;
    const start = scroller.scrollTop;
    const started = search;
    const seen = new Set();
    let height = 0;
    let count = 0;
    let idleSince = view.performance.now();
    let nudged = false;
    let ended = false;
    notice = null;
    actions.scan();
    while (!stopped && !run.stop) {
      sweep();
      if (run.stop) break;
      for (const [card, control] of mounted) {
        if (seen.has(control.libraryId) || !control.isCurrent()) continue;
        seen.add(control.libraryId);
        if (!selected.has(control.libraryId)) select(card, control.libraryId);
      }
      refreshBulk();
      const now = view.performance.now();
      // Meta does not load more ads in a hidden tab, so that time is not idle.
      if (doc.hidden || scroller.scrollHeight > height + 4 || seen.size > count) idleSince = now;
      height = scroller.scrollHeight;
      count = seen.size;
      const atEnd = scroller.scrollTop + scroller.clientHeight >= height - 8;
      if (!atEnd && !nudged) idleSince = now;
      if (now - idleSince > (count >= (reportedTotal()?.count ?? Infinity) ? 3000 : 10000)) {
        ended = true;
        break;
      }
      nudged = atEnd;
      // A small step back at the end wakes loaders that only react to scrolling.
      scroller.scrollBy({ top: atEnd ? -400 : Math.max(400, scroller.clientHeight * 0.85), behavior: "instant" });
      await new Promise(resolve => view.setTimeout(resolve, 300));
    }
    if (stopped || loading !== run) return;
    loading = null;
    if (search === started) scroller.scrollTo({ top: start, behavior: "instant" });
    const total = reportedTotal();
    if (selected.size) {
      notice = {
        text: ended ? `All ${count} loaded` : `Stopped at ${count} loaded`,
        title: ended && total && total.count !== count
          ? `Meta shows ${total.text} results, which is a rounded estimate. It stopped sending more ads after ${count}.` : ""
      };
    }
    refreshBulk();
  }

  function toggleAll(checked) {
    notice = null;
    if (checked) {
      void loadAll();
      return;
    }
    if (loading) loading.stop = true;
    selected.clear();
    refreshBulk();
  }

  function refreshBulk() {
    if (!bulk) return;
    const ads = new Map();
    for (const [card, control] of mounted) {
      const id = control.libraryId;
      control.check.checked = selected.has(id);
      ads.set(id, Math.max(ads.get(id) ?? 0, actions.countVideos(card, id)));
    }
    const loaded = [...ads.keys()];
    const picked = loaded.filter(id => selected.has(id)).length;
    for (const [id, item] of selected) ads.set(id, Math.max(ads.get(id) ?? 0, item.videos));
    let videos = 0;
    let pickedVideos = 0;
    for (const [id, count] of ads) {
      videos += count;
      if (selected.has(id)) pickedVideos += count;
    }
    const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
    bulk.bar.hidden = ads.size === 0;
    bulk.all.checked = loaded.length > 0 && picked === loaded.length;
    bulk.all.indeterminate = selected.size > 0 && !bulk.all.checked;
    text(bulk.count, `${selected.size} of ${ads.size} ads selected · ${pickedVideos} of ${videos} videos`);
    bulk.clear.hidden = selected.size === 0;
    bulk.spinner.hidden = !loading && !sending;
    if (loading) {
      const total = reportedTotal();
      text(bulk.status, `Loading ads… ${loaded.length}${total ? ` of ${total.text}` : ""}`);
      bulk.status.title = "Keep this tab in front until all ads are loaded.";
      text(bulk.go, "Stop");
      bulk.go.title = "Stop loading and keep the ads selected so far";
      bulk.go.disabled = false;
    } else {
      text(bulk.status, sending ? "Preparing files…" : notice?.text ?? "");
      bulk.status.title = notice?.title ?? "";
      text(bulk.go, selected.size ? `Download ${selected.size}` : "Download");
      bulk.go.title = "Save the selected ads to one folder";
      bulk.go.disabled = sending || selected.size === 0;
    }
    bulk.status.hidden = !bulk.status.textContent;
  }

  async function downloadSelected() {
    if (loading) {
      loading.stop = true;
      return;
    }
    if (sending || !selected.size) return;
    sending = true;
    notice = null;
    refreshBulk();
    try {
      actions.scan();
      sweep();
      for (const [card, control] of mounted) {
        const item = selected.get(control.libraryId);
        if (item && control.isCurrent()) item.payload = actions.buildPayload(card, control.libraryId, true) ?? item.payload;
      }
      const ads = [...selected].map(([libraryId, item]) => ({ libraryId, rank: item.rank, payload: item.payload }))
        .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
      await actions.onBulk(ads, bulk.quality.value);
      notice = { text: "Saving in the new tab" };
    } catch (error) {
      notice = { text: "Could not start", title: String(error?.message ?? error).slice(0, 240) };
    }
    sending = false;
    refreshBulk();
  }

  function settingsSummary() {
    try {
      return actions.settingsSummary();
    } catch {
      return "Download settings";
    }
  }

  function mount(card, libraryId) {
    const host = doc.createElement("div");
    host.setAttribute("data-adlib-inline", "download");
    host.style.cssText = "display:block; position:absolute; top:36px; right:8px; z-index:1; line-height:0;";
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${Jt}</style><div class="wrap"><button type="button" part="button" data-state="idle" aria-label="Download this ad" title="Download this ad"><span class="icon"></span></button><button type="button" part="copy" data-copy data-state="idle" hidden><span class="icon"></span></button><label class="pick" title="Select for bulk download"><input type="checkbox" aria-label="Select ad ${libraryId} for bulk download"></label></div>`;
    const button = at(shadow);
    const icon = shadow.querySelector(".icon");
    const labels = {
      idle: "Download this ad",
      busy: "Downloading this ad",
      queued: "Downloading this ad",
      done: "Ad saved",
      partial: "Ad saved partially",
      error: "Download failed, retry"
    };
    const api = {
      setState(state, label, tooltip) {
        if (!host.isConnected) return;
        button.dataset.state = state;
        button.setAttribute("aria-label", label ?? labels[state]);
        button.title = tooltip ?? (state === "idle" ? `Download this ad · ${settingsSummary()}` : label ?? settingsSummary());
        icon.innerHTML = state === "busy" || state === "queued" ? '<span class="spinner"></span>' : Yt(state);
        if (state === "done") view.setTimeout(() => api.setState("idle"), 7000);
      }
    };

    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (button.dataset.state === "busy" || button.dataset.state === "queued") return;
      // React can repurpose a card before the batched observer reconciles it.
      if (host.parentElement !== card || !card.getClientRects().length || downloaderCardId(card) !== libraryId) {
        scheduleSweep();
        return;
      }
      const payload = actions.buildPayload(card, libraryId);
      if (!payload) {
        api.setState("error", "Media not loaded yet", "The media for this ad has not loaded yet. Scroll the card into view and try again.");
        return;
      }
      api.setState("busy", "Downloading this ad");
      try {
        actions.onDownload(payload, api);
      } catch (error) {
        api.setState("error", "Retry", String(error).slice(0, 240));
      }
    }, true);

    const copy = shadow.querySelector("[data-copy]");
    const setCopyState = (state, label) => {
      copy.dataset.state = state;
      copy.setAttribute("aria-label", label);
      copy.title = label;
      copy.firstElementChild.innerHTML = state === "busy" ? '<span class="spinner"></span>' : state === "idle" ? copyIcon : Yt(state);
    };
    const copyLabel = "Copy carousel as one image";
    setCopyState("idle", copyLabel);
    copy.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (copy.dataset.state === "busy") return;
      if (host.parentElement !== card || !card.getClientRects().length || downloaderCardId(card) !== libraryId) {
        scheduleSweep();
        return;
      }
      setCopyState("busy", "Copying carousel. Keep this tab open.");
      try {
        const payload = actions.buildPayload(card, libraryId);
        if (!payload) throw new Error("The media for this ad has not loaded yet. Scroll the card into view and try again.");
        await actions.onCopy(payload);
        setCopyState("done", "Carousel copied as one image");
        view.setTimeout(() => { if (copy.dataset.state === "done") setCopyState("idle", copyLabel); }, 7000);
      } catch (error) {
        setCopyState("error", `Copy failed, retry. ${String(error?.message ?? error).slice(0, 240)}`);
      }
    }, true);
    // Media can load after the control mounts, so sweeps repeat this check.
    const refreshCopy = () => {
      if (copy.hidden && actions.isCarousel(card, libraryId)) copy.hidden = false;
    };

    const isCurrent = () => host.parentElement === card && card.getClientRects().length > 0 && downloaderCardId(card) === libraryId;
    const check = shadow.querySelector(".pick input");
    check.checked = selected.has(libraryId);
    // Keep the click away from the card's own links without blocking the checkbox.
    shadow.querySelector(".pick").addEventListener("click", event => event.stopPropagation());
    check.addEventListener("change", () => {
      if (!isCurrent()) {
        check.checked = !check.checked;
        scheduleSweep();
        return;
      }
      notice = null;
      if (check.checked) select(card, libraryId);
      else selected.delete(libraryId);
      refreshBulk();
    });

    const release = anchorDownloaderControl(card);
    card.appendChild(host);
    api.setState("idle");
    refreshCopy();
    return {
      host, check, isCurrent, libraryId, button, refreshCopy,
      remove() {
        host.remove();
        release();
      }
    };
  }

  function mountSettings() {
    if (settingsHost?.isConnected) return;
    settingsHost = doc.createElement("div");
    settingsHost.setAttribute("data-adlib-inline", "settings");
    settingsHost.style.cssText = "position:fixed; right:18px; bottom:18px; z-index:2147483001; line-height:0;";
    const shadow = settingsHost.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${qt}</style><div class="dock"><button type="button" part="button" aria-label="Creative Download settings" title="Creative Download settings"><span class="gear">${Wt}</span></button><div class="bulk" role="group" aria-label="Bulk download" hidden><label title="Load and select every ad in this search"><input type="checkbox" data-select-all>Select all</label><span data-count></span><button type="button" data-clear title="Untick all selected ads" hidden>Clear</button><span class="ring" aria-hidden="true" hidden></span><span data-status role="status" hidden></span><select data-quality aria-label="Download quality" title="Fast saves SD videos and smaller images. HD saves the largest files."><option value="sd">Fast (SD)</option><option value="hd">HD</option></select><button type="button" data-bulk-download disabled>Download</button></div></div>`;
    bulk = {
      bar: shadow.querySelector(".bulk"),
      all: shadow.querySelector("[data-select-all]"),
      count: shadow.querySelector("[data-count]"),
      status: shadow.querySelector("[data-status]"),
      spinner: shadow.querySelector(".ring"),
      quality: shadow.querySelector("[data-quality]"),
      clear: shadow.querySelector("[data-clear]"),
      go: shadow.querySelector("[data-bulk-download]")
    };
    bulk.all.addEventListener("change", () => toggleAll(bulk.all.checked));
    bulk.clear.addEventListener("click", () => toggleAll(false));
    bulk.go.addEventListener("click", downloadSelected);
    settingsButton = at(shadow);
    settingsButton.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      actions.onOpenSettings();
    }, true);
    doc.documentElement.appendChild(settingsHost);
  }

  function refreshSettings() {
    const summary = settingsSummary();
    if (settingsHost?.isConnected) settingsButton.title = `Creative Download settings · ${summary}`;
    for (const { host, button } of mounted.values()) {
      if (host.isConnected && button.dataset.state === "idle") button.title = `Download this ad · ${summary}`;
    }
  }

  function sweep() {
    if (stopped) return;
    view.clearTimeout(timer);
    timer = undefined;
    // A new brand, keyword or filter starts with nothing selected.
    if (searchKey() !== search) {
      search = searchKey();
      if (loading) loading.stop = true;
      selected.clear();
      notice = null;
    }
    let cards;
    try {
      cards = Ft(doc);
    } catch {
      return;
    }
    for (const [card, control] of mounted) {
      if (cards.get(card) === control.libraryId && control.host.parentElement === card) {
        control.refreshCopy();
        continue;
      }
      control.remove();
      mounted.delete(card);
    }
    for (const [card, libraryId] of cards) {
      if (mounted.has(card)) continue;
      try {
        mounted.set(card, mount(card, libraryId));
      } catch {
        // A native card may be removed or replaced while the page updates.
      }
    }
    // Cards appear in the page in Ad Library order, so position is the rank.
    ranks = new Map([...new Set(cards.values())].map((id, index) => [id, index + 1]));
    for (const [card, control] of mounted) {
      const item = selected.get(control.libraryId);
      if (!item) continue;
      // Media can finish loading after an ad was selected.
      if (item.payload === null) select(card, control.libraryId);
      else item.rank = ranks.get(control.libraryId) ?? item.rank;
    }
    mountSettings();
    refreshSettings();
    refreshBulk();
  }

  function scheduleSweep() {
    if (!stopped && timer === undefined) timer = view.setTimeout(sweep, 350);
  }

  sweep();
  const interval = view.setInterval(sweep, 1500);
  const observer = new MutationObserver(scheduleSweep);
  observer.observe(doc.documentElement, { childList: true, subtree: true, characterData: true });
  return {
    sweep, refreshSettings,
    destroy() {
      stopped = true;
      observer.disconnect();
      view.clearInterval(interval);
      view.clearTimeout(timer);
      for (const control of mounted.values()) control.remove();
      mounted.clear();
      settingsHost?.remove();
    }
  };
}
const ct=window,g={maps:T(),structured:[]};let dt=st({}),O=null;function Kt(t){return new Promise(e=>window.setTimeout(e,t))}function P(t){return new Promise(e=>{try{chrome.runtime.sendMessage(t,n=>{chrome.runtime.lastError,e(n??null)})}catch{e(null)}})}function Zt(t){return t.includes("video_hd_url")||t.includes("video_sd_url")||t.includes("original_image_url")&&t.includes("resized_image_url")||t.includes("ad_archive_id")&&t.includes("start_date")}function lt(t){try{Ot(g,Pt(t).parsed)}catch{}}function te(t){if(t.source!==window)return;const e=t.data;if(!e||e.__adlib!=="payload"||typeof e.text!="string"||e.text.length===0)return;const n=e.text.length>8388608?e.text.slice(0,8388608):e.text;Zt(n)&&lt(Et(n))}function X(){try{const t=document.documentElement?.outerHTML??"";if(!t||t.length>16*1024*1024)return;lt(Dt(t))}catch{}}async function ut(){const t=await P({type:"settings:get"});t?.ok&&t.data?.defaults&&(dt=st(t.data.defaults),O?.refreshSettings())}function ee(){const t=dt,e=t.videoQuality==="hd"?"HD video, SD fallback":"SD video",n=t.imageQuality==="hd"?"original images":"displayed images",r=t.carouselOutput==="stitched"?"stitched carousels":t.carouselOutput==="both"?"stitched and separate cards":"separate carousel cards";return`${e} · ${n} · ${r}`}function ne(t,e,n){const r=T(),o=a=>{if(!a)return;const c=j(a);c&&(g.maps.hd[c]&&(r.hd[c]=g.maps.hd[c]),g.maps.sd[c]&&(r.sd[c]=g.maps.sd[c]),g.maps.durations[c]!==void 0&&(r.durations[c]=g.maps.durations[c]))},s=a=>{if(!a)return;const c=L(a);g.maps.imageHd[c]&&(r.imageHd[c]=g.maps.imageHd[c])};for(const a of t.cards)a.kind==="video"?o(a.url):s(a.url);for(const a of e?.cards??[])a.kind==="video"?(o(a.hd),o(a.sd)):(s(a.sd),s(a.hd));const i=g.maps.adDates[n];return i&&(r.adDates[n]=i),r}function re(t,e,skipScan){let n=g.structured.find(s=>s.libraryId===e)??null;n||(skipScan||X(),n=g.structured.find(s=>s.libraryId===e)??null),n&&n.cards.length===0&&(n=null);const r=zt(t,e);if(!r&&!n)return null;const o={kind:n&&n.cards.length>1?"carousel":n?.cards[0]?.kind??"video",url:"https://www.facebook.com/ads/library/",libraryId:e,top:0,cards:[],dateText:(t.innerText||t.textContent||"").slice(0,2e3)};return{libraryId:e,brand:Bt(document),pageUrl:location.href,pageTitle:document.title,userAgent:navigator.userAgent,dom:r??o,ad:n,maps:ne(r??o,n,e)}}function oe(t,e){(async()=>{const n=await P({type:"ad:download",payload:t}),r=n?.data?.jobId;if(!n?.ok||!r){e.setState("error","Retry",n?.error??"Could not start the download.");return}e.setState("queued","Queued");const o=Date.now()+6*6e4;for(;Date.now()<o;){await Kt(1e3);const s=await P({type:"job:get",jobId:r}),i=s?.data?.job;if(!s?.ok||!i){e.setState("error","Retry","The download status is unavailable.");return}if(i.status==="completed"){e.setState("done","Saved");return}const savedAny=(i.downloads||[]).some(r=>r.state==="complete"||(r.bytes??0)>0)||(i.stitches||[]).some(r=>r.state==="complete");if(i.status==="completed-with-errors"){e.setState("partial","Ad saved partially",i.error??"Some files failed.");return}if(i.status==="failed"||i.status==="cancelled"){if(savedAny){e.setState("partial","Ad saved partially",i.error??"Some files were saved, but the job did not finish.")}else{e.setState("error","Retry",i.error??"The download did not finish.")}return}e.setState("busy","Saving…")}e.setState("error","Retry","The download took too long. Open Creative Downloads in settings.")})()}// Matches the worker's carousel rule without parsing the page again.
function isCarouselCard(card, libraryId) {
  const ad = g.structured.find(item => item.libraryId === libraryId);
  if (ad && /CAROUSEL/i.test(ad.format ?? "")) return ad.cards.length > 1;
  if (ad && /multiple versions/i.test(card.textContent ?? "")) return false;
  const media = Array.from(card.querySelectorAll("video, img")).filter(item => Ht(item) && Y(it(item)));
  return new Set(media.map(item => $t(item.tagName, it(item)))).size > 1;
}

async function startBulk(ads, quality) {
  const params = new URLSearchParams(location.search);
  const label = (params.get("view_all_page_id") ? Bt(document) : params.get("q")) || Bt(document);
  const reply = await P({ type: "ad:bulk", label, ads, quality });
  if (!reply?.ok) throw new Error(reply?.error ?? "The extension did not respond. Reload this page.");
}

// Carousels and ads with multiple versions can hold several different videos.
function countVideos(card, libraryId) {
  const distinct = urls => new Set(urls.filter(Boolean).map(url => j(url) ?? L(url))).size;
  const ad = g.structured.find(item => item.libraryId === libraryId);
  return Math.max(distinct((ad?.cards ?? []).filter(item => item.kind === "video").map(item => item.sd ?? item.hd)),
    distinct(Array.from(card.querySelectorAll("video")).filter(Ht).map(it)));
}

async function carouselPng(payload) {
  const reply = await P({ type: "ad:copy", payload });
  if (!reply?.ok || !reply.data?.dataUrl) throw new Error(reply?.error ?? "The carousel could not be prepared.");
  const [header, data] = reply.data.dataUrl.split(",");
  const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: header.slice(5).split(";")[0] }));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0);
  bitmap.close();
  // Browsers accept PNG, not WebP, as a clipboard image.
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The carousel image could not be encoded.")), "image/png"));
}

async function copyCarousel(payload) {
  let cause = null;
  const png = carouselPng(payload).catch(error => { cause = error; throw error; });
  png.catch(() => {});
  try {
    // Start the write during the click. Chrome waits for the image promise.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  } catch (error) {
    throw cause ?? new Error(document.hasFocus() ? `Chrome blocked the copy: ${error.message}` : "Keep this tab in front until the copy finishes.");
  }
}

function se(){P({type:"ad:open-settings"})}function ie(){window.addEventListener("message",te,!1),X(),ut();try{O=Gt(document,{buildPayload:re,onDownload:oe,onCopy:copyCarousel,isCarousel:isCarouselCard,countVideos,scan:X,onBulk:startBulk,onOpenSettings:se,settingsSummary:ee})}catch{O=null}window.setTimeout(()=>{X(),O?.sweep()},1500);try{chrome.storage.onChanged.addListener((t,e)=>{e==="local"&&t["adlib.settings.v1"]&&ut()})}catch{}}ct.__adlibContentV1||(ct.__adlibContentV1=!0,chrome.storage.sync.get({adLibraryDownloader:true},function(t){t&&t.adLibraryDownloader&&ie()}))})();
