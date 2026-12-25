const sharp=require('sharp'),fs=require('node:fs');
(async()=>{
 const images={};
 for(const [file,title] of Object.entries({classroom:"Sunny classroom",ocean:"Under the sea",space:"Starry night"})){
 const bytes=await sharp('backgrounds/'+file+'.png').webp({quality:89}).toBuffer();
 images[title]='data:image/webp;base64,'+bytes.toString('base64');
 }
 fs.writeFileSync('scenes.js','const sceneImages='+JSON.stringify(images)+';\n');
})();
