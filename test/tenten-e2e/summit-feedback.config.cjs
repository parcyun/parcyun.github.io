const path=require('node:path');
const app=process.env.TENTEN_TEST_URL||'http://127.0.0.1:43895';
const api=process.env.TENTEN_API_URL||new URL(app).origin;
if([app,api].some(url=>!['127.0.0.1','localhost'].includes(new URL(url).hostname))&&process.env.TENTEN_LIVE_QA_APPROVED!=='1')throw Error('Live QA requires the parent start signal and TENTEN_LIVE_QA_APPROVED=1');
module.exports={
 testDir:'.',testMatch:'summit-feedback.spec.cjs',outputDir:path.join(__dirname,'test-results','summit-feedback'),timeout:45000,workers:1,
 use:{baseURL:app,channel:'chrome',screenshot:'only-on-failure'},
 ...(process.env.TENTEN_TEST_URL?{}:{webServer:{command:'node test/tenten-e2e/coop-layout-server.mjs',cwd:path.resolve(__dirname,'../..'),url:'http://127.0.0.1:43895/tentencross/',reuseExistingServer:false}}),
 reporter:[['list'],['json',{outputFile:path.join(__dirname,'test-results','summit-feedback-results.json')}]],
};
