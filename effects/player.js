(async function () {
  const config = await fetch('effects/data.json').then(response => response.json());
  const cache = new Map();
  function load(name, alpha) {
    if (!cache.has(name)) cache.set(name, (async () => {
      const image = new Image();
      image.src = 'effects/' + name;
      await image.decode();
      let pixels;
      if (alpha) {
        const buffer = document.createElement('canvas');
        buffer.width = image.width;
        buffer.height = image.height;
        const ctx = buffer.getContext('2d');
        ctx.drawImage(image, 0, 0);
        pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      }
      return {image, pixels};
    })());
    return cache.get(name);
  }
  async function prepare(section) {
    const number = Number(section.id.slice(1));
    const {layers, order} = config[number];
    const fallback = section.querySelector('img');
    if (number === 19) {
      const region = layers[0];
      const frame = document.createElement('div');
      frame.className = 'frame';
      fallback.replaceWith(frame);
      frame.append(fallback);
      const link = document.createElement('a');
      link.href = 'qaqpa.html';
      link.className = 'gameLink';
      link.ariaLabel = 'Сиқырлы қақпа';
      link.style.cssText = 'left:'+region.x/9.6+'%;top:'+region.y/5.4+'%;width:'+region.w/9.6+'%;height:'+region.h/5.4+'%';
      frame.append(link);
      return;
    }
    const base = await load('base'+number+'.jpg',false);
    await Promise.all(layers.map(async layer => {
      Object.assign(layer, await load(layer.src,true), {opacity:layer.entr ? 0 : 1, dx:0, dy:0});
      if (layer.path) {
        layer.curve = document.createElementNS('http://www.w3.org/2000/svg','path');
        layer.curve.setAttribute('d', layer.path);
        layer.length = layer.curve.getTotalLength();
      }
    }));
    const canvas = document.createElement('canvas');
    canvas.width = 1600; canvas.height = 900;
    canvas.ariaLabel = 'Интерактивті слайд '+number;
    const ctx = canvas.getContext('2d');
    ctx.scale(1600/960,900/540);
    let step = 0, pending = false;
    function draw(now) {
      pending = false;
      ctx.globalAlpha = 1;
      ctx.drawImage(base.image,0,0,960,540);
      let running = false;
      for (const s of layers) {
        if (s.moveStart !== undefined) {
          const t = Math.min(1, (now-s.moveStart)/2000);
          const eased = t < .5 ? 2*t*t : 1-2*(1-t)*(1-t);
          const point = s.curve.getPointAtLength(s.length*eased);
          s.dx = point.x; s.dy = point.y;
          if (t===1) delete s.moveStart; else running=true;
        }
        if (s.fade) {
          const f=s.fade, t=Math.min(1,(now-f.start)/f.duration);
          s.opacity=f.from+(f.to-f.from)*t;
          if (t===1) delete s.fade; else running=true;
        }
        if (s.opacity>0) {
          ctx.globalAlpha=s.opacity;
          ctx.drawImage(s.image,s.x+s.dx,s.y+s.dy,s.w,s.h);
        }
      }
      if(running) queue();
    }
    function queue() {
      if(!pending) {pending=true;requestAnimationFrame(draw);}
    }
    function hit(s,x,y) {
      if(s.opacity<.05 || s.fade?.to===0) return false;
      const u=(x-s.x-s.dx)/s.w, v=(y-s.y-s.dy)/s.h;
      if(u<0||u>=1||v<0||v>=1)return false;
      return s.pixels[4*(Math.floor(v*s.image.height)*s.image.width+Math.floor(u*s.image.width))+3]>20;
    }
    function fade(s,to) {
      s.fade={start:performance.now(),duration:to?s.entr:s.exit,from:s.opacity,to};
    }
    canvas.addEventListener('click',event=>{
      const rect=canvas.getBoundingClientRect();
      const x=(event.clientX-rect.left)*960/rect.width;
      const y=(event.clientY-rect.top)*540/rect.height;
      const target=layers.slice().reverse().find(s=>hit(s,x,y));
      if(number===23) {
        if(target)fade(target,0);
      } else if(number===1) {
        if(target?.curve)target.moveStart=performance.now();
        else if(step===0){layers.forEach(s=>fade(s,0));step++;}
      } else if(step<order.length) {
        const s=layers.find(s=>s.id===order[step++]);
        fade(s,s.entr?1:0);
      }
      queue();
    });
    draw(performance.now());
    fallback.replaceWith(canvas);
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      observer.unobserve(entry.target);
      prepare(entry.target).catch(console.error);
    }
  },{root:document.querySelector('main'),rootMargin:'0px 30%'});
  for(const number of Object.keys(config)) observer.observe(document.getElementById('s'+number));
})();
