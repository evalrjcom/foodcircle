// Classic-script startup diagnostics work even if an ES module fails to load.
(function(){
 var ready=false, app=document.getElementById('app'), timer;
 function status(message){var node=document.getElementById('boot-status');if(node)node.textContent=message}
 function fail(error){if(ready)return;clearTimeout(timer);app.removeAttribute('aria-busy');if(!document.getElementById('boot-status')){app.textContent='';var section=document.createElement('section');section.className='card';var h=document.createElement('h1');h.textContent='FoodCircle could not start';section.appendChild(h);var p=document.createElement('p');p.id='boot-status';section.appendChild(p);var link=document.createElement('a');link.href='./start.html?db=main&v=035';link.textContent='Retry compatibility mode';section.appendChild(link);var recovery=document.createElement('a');recovery.href='./recovery.html?v=035';recovery.textContent='Recover saved data';section.appendChild(document.createElement('br'));section.appendChild(recovery);app.appendChild(section)}status('Startup error: '+String(error&&error.message||error||'Unknown error')+'. Saved database has not been reset.')}
 window.foodcircleBoot={status:status,fail:fail,done:function(){ready=true;clearTimeout(timer)}};
 window.addEventListener('error',function(event){if(!ready&&event.target&&event.target.tagName==='SCRIPT')fail('A required application script could not be loaded');else if(!ready&&event.message)fail(event.message)},true);
 window.addEventListener('unhandledrejection',function(event){if(!ready)fail(event.reason)});
 timer=setTimeout(function(){fail('Startup did not complete. Use compatibility mode or recover your database')},45000);
})();
