const path=require('node:path');
module.exports={
 testDir:'.',testMatch:'corpus.spec.cjs',outputDir:path.join(__dirname,'test-results','corpus'),timeout:120000,workers:1,
 use:{baseURL:'http://127.0.0.1:43895',channel:'chrome',viewport:{width:1280,height:900},screenshot:'only-on-failure'},
 webServer:{command:'node test/tenten-e2e/coop-layout-server.mjs',cwd:path.resolve(__dirname,'../..'),url:'http://127.0.0.1:43895/tentencross/',reuseExistingServer:false},
 reporter:[['list'],['json',{outputFile:path.join(__dirname,'test-results','corpus-results.json')}]],
};
