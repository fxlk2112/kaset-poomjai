/* Manual image navigation only: viewing evidence cannot mutate the record. */
(function(root){
  'use strict';
  let dialog, images=[], current=0, previousFocus, gesture;
  const api={
    open(urls,index=0){
      images=urls.filter(Boolean);if(!images.length)return;
      current=((Number(index)||0)%images.length+images.length)%images.length;
      if(!dialog){
        dialog=document.createElement('dialog');dialog.className='evidence-dialog';dialog.setAttribute('aria-labelledby','evidenceViewerTitle');
        dialog.innerHTML='<header><h2 id="evidenceViewerTitle">รูปหลักฐาน</h2><button type="button" data-evidence-close aria-label="ปิดรูปหลักฐาน">×</button></header><figure><img alt="" draggable="false"><p data-evidence-error hidden>โหลดรูปไม่สำเร็จ กรุณาลองเปิดรูปใหม่</p></figure><footer><button type="button" data-evidence-prev aria-label="รูปก่อนหน้า">‹ ก่อนหน้า</button><span role="status" aria-live="polite"></span><button type="button" data-evidence-next aria-label="รูปถัดไป">ถัดไป ›</button></footer>';
        dialog.querySelector('[data-evidence-close]').onclick=()=>this.close();
        dialog.querySelector('[data-evidence-prev]').onclick=()=>this.move(-1);
        dialog.querySelector('[data-evidence-next]').onclick=()=>this.move(1);
        dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.move(e.key==='ArrowLeft'?-1:1);}});
        const figure=dialog.querySelector('figure');
        figure.addEventListener('pointerdown',e=>{gesture=e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;});
        figure.addEventListener('pointercancel',()=>gesture=null);
        figure.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)this.move(dx<0?1:-1);});
        dialog.addEventListener('close',()=>{images=[];dialog.querySelector('img').removeAttribute('src');if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
        document.body.append(dialog);
      }
      if(!dialog.open){previousFocus=document.activeElement;dialog.showModal();}
      this.render();
    },
    move(delta){if(!images.length)return;current=(current+delta+images.length)%images.length;this.render();},
    render(){
      const img=dialog.querySelector('img'),error=dialog.querySelector('[data-evidence-error]');error.hidden=true;
      img.onload=()=>error.hidden=true;img.onerror=()=>error.hidden=false;
      img.alt=`รูปหลักฐาน ${current+1} จาก ${images.length}`;img.src=images[current];
      dialog.querySelector('[role=status]').textContent=`${current+1} / ${images.length}`;
      dialog.querySelector('[data-evidence-prev]').disabled=images.length<2;dialog.querySelector('[data-evidence-next]').disabled=images.length<2;
    },
    close(){dialog?.close();}
  };
  root.EvidenceViewer=api;
})(window);
