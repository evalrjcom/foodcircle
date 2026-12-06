// Catch missing modules, stale exports, syntax errors and failed application initialization.
import('./app.js?v=038').then(function(app){return app.start()}).then(function(){window.foodcircleBoot.done()}).catch(function(error){window.foodcircleBoot.fail(error)});
