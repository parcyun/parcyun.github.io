const path=require('node:path');
module.exports={
 testDir:'.',testMatch:'admin-ui.spec.cjs',timeout:30000,workers:1,
 use:{baseURL:'http://127.0.0.1:43894',channel:'chrome',viewport:{width:1280,height:900},screenshot:'only-on-failure'},
 webServer:{command:'node test/tenten-e2e/admin-ui-server.mjs',cwd:path.resolve(__dirname,'../..'),url:'http://127.0.0.1:43894/admin/',reuseExistingServer:false},
 reporter:[['list'],['json',{outputFile:'test-results/admin-ui-results.json'}]],
};
