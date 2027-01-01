const http=require('http'),fs=require('fs'),path=require('path'),https=require('https');
const port=process.env.PORT||3000;
const data=[["2027-01-06","bbbt.indevs.in"],["2027-01-12","NamesLink .xyz券"],["2027-01-19","mster/mastr.indevs.in"],["2027-01-29","Telegram Premium"],["2027-05-11","oouuce.cyou/bond"],["2027-05-12","NicNames一批域名"],["2027-05-30","pp.os.kg等"],["2027-12-02","mf.kz.ci"],["2027-12-09","vvicb.com和.cv"],["2027-12-23","eoocn/eoeoc.com"],["2027-12-25","tcdabo.com"],["2027-12-30","NameOcean免费机"]];
function sendTG(text){
 const token=process.env.TG_BOT_TOKEN,chat=process.env.TG_CHAT_ID;
 if(!token||!chat)return;
 const body=JSON.stringify({chat_id:chat,text:text});
 const req=https.request({hostname:'api.telegram.org',path:'/bot'+token+'/sendMessage',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>res.resume());
 req.on('error',()=>{});req.end(body);
}
function check(){
 const today=new Date();today.setHours(0,0,0,0);
 data.forEach(function(x){
  const days=Math.round((new Date(x[0]+'T00:00:00')-today)/86400000);
  if([30,7,3,1,0].includes(days))sendTG('到期提醒：'+x[1]+' '+x[0]+'，还剩 '+days+' 天');
 });
}
setInterval(check,6*60*60*1000);check();
http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync(path.join(__dirname,'index.html')));}).listen(port);
