import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir=path.dirname(fileURLToPath(import.meta.url));
const legacyAdminCandidates=[
  path.resolve(frontendDir,'admin.html'),
  path.resolve(frontendDir,'../frontend-dist/admin.html'),
  path.resolve(frontendDir,'dist/admin.html'),
  path.resolve(frontendDir,'../frontend-dist/dist/admin.html')
];
const legacyAdminSource=legacyAdminCandidates.find(candidate=>fs.existsSync(candidate));
if(!legacyAdminSource)throw new Error('The existing admin dashboard shell could not be found.');
// Cache before Vite clears its output directory during a production build.
const legacyAdminMarkup=fs.readFileSync(legacyAdminSource,'utf8');

function adminHtml(){
  return legacyAdminMarkup
    .replace(/(["'])\/?(?:\.\/)?assets\/css\/admin\.100012cefd\.css/g,'$1/legacy/assets/css/admin.100012cefd.css')
    .replace(/(["'])\/?(?:\.\/)?assets\/js\/admin\.9a74483567\.js/g,'$1/legacy/assets/js/admin.9a74483567.js');
}

function restoreAdminDashboard(){
  return {
    name:'restore-admin-dashboard',
    configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        const pathname=new URL(req.url||'/','http://localhost').pathname.replace(/\/+$/,'')||'/';
        if(pathname==='/admin/dealers'){
          res.statusCode=302; res.setHeader('Location','/admin'); res.end(); return;
        }
        if(pathname!=='/admin'&&pathname!=='/admin.html') return next();
        const html=await server.transformIndexHtml('/admin',adminHtml());
        res.statusCode=200; res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(html);
      });
    },
    writeBundle(options){
      const outDir=path.resolve(frontendDir,options.dir||'dist');
      fs.writeFileSync(path.join(outDir,'admin.html'),adminHtml(),'utf8');
    }
  };
}

export default defineConfig({ plugins:[react(),restoreAdminDashboard()] });
