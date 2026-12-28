(()=>{const d=document,R=matchMedia('(prefers-reduced-motion: reduce)').matches,IO='IntersectionObserver' in window;
const c=d.getElementById('copy');if(c)c.addEventListener('click',async()=>{let t='Copied';try{await navigator.clipboard.writeText(c.dataset.email)}catch(_){t='Copy failed: select the address'}c.textContent=t;setTimeout(()=>c.textContent='Copy email',2000)});
const marks=d.querySelectorAll('.mark');
if(R||!IO){marks.forEach(x=>x.classList.add('in'));return}
d.documentElement.classList.add('js');
// titles: wrap the title text so it can rise inside a mask
d.querySelectorAll('.paper h2').forEach(h=>{const t=[...h.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!t)return;const l=d.createElement('span'),s=d.createElement('span');l.className='ln';s.textContent=t.textContent;l.append(s);t.replaceWith(l)});
// notes: keep the real text for screen readers, type a visual copy
d.querySelectorAll('.notes').forEach(n=>{let i=0;n.querySelectorAll('p:not(.go)').forEach(p=>{const sr=d.createElement('span'),tw=d.createElement('span');sr.className='sr';tw.className='tw';tw.setAttribute('aria-hidden','true');
[...p.childNodes].forEach(x=>sr.append(x.cloneNode(true)));
p.childNodes.forEach(x=>{if(x.nodeType===3)[...x.textContent].forEach(ch=>{const e=d.createElement('i');e.textContent=ch;e.style.setProperty('--i',i++);tw.append(e)});else tw.append(x.cloneNode(true))});
p.replaceChildren(sr,tw)})});
// intro line: words
const lede=d.querySelector('.lede');if(lede){const words=lede.textContent.trim().split(' ');lede.textContent='';words.forEach((w,i)=>{const a=d.createElement('span'),b=d.createElement('span');a.className='w';b.textContent=w;b.style.setProperty('--i',i);a.append(b);lede.append(a,i<words.length-1?' ':'')})}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.2});
d.querySelectorAll('.paper,.group,.lede,.about,.contact').forEach(x=>io.observe(x));
const mo=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');mo.unobserve(e.target)}}),{threshold:.6});
marks.forEach(x=>mo.observe(x));
})();
