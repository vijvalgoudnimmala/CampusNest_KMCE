/* restores the deep link saved by 404.html */

    (function(){
      // If loaded via a 404 redirect, restore the intended URL from sessionStorage
      var redirect = sessionStorage.getItem('__spa_redirect');
      if(redirect){
        sessionStorage.removeItem('__spa_redirect');
        try { history.replaceState(null, '', redirect); } catch(e){}
      }
    })();
  