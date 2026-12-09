const path=require('node:path'),fs=require('node:fs');
const{webkit}=require('@playwright/test');
const projects=[
 {name:'desktop-chrome',use:{browserName:'chromium',channel:'chrome',viewport:{width:1280,height:900}}},
 {name:'android-tablet-chrome',use:{browserName:'chromium',channel:'chrome',viewport:{width:1280,height:800},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}},
];
if(fs.existsSync(webkit.executablePath()))projects.push({name:'iphone-webkit',use:{browserName:'webkit',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3}});
module.exports={testDir:'.',testMatch:'focus-integration.spec.cjs',outputDir:path.join(__dirname,'test-results','focus-integration'),timeout:30000,workers:1,projects,use:{baseURL:'http://127.0.0.1:43895',screenshot:'only-on-failure'},webServer:{command:'node test/tenten-e2e/coop-layout-server.mjs',cwd:path.resolve(__dirname,'../..'),url:'http://127.0.0.1:43895/tentencross/',reuseExistingServer:false},reporter:[['list'],['json',{outputFile:path.join(__dirname,'test-results','focus-integration-results.json')}]]};
