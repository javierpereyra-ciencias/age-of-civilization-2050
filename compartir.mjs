// Sirve Jugar.html, y solo ese archivo, a los dispositivos de la misma red wifi.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {networkInterfaces} from 'node:os'
const port=Number(process.argv[2])||8050
const file=new URL('./Jugar.html',import.meta.url)
createServer(async(req,res)=>{
 if(req.url.split('?')[0]!=='/')return res.writeHead(404).end()
 try{res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(await readFile(file))}
 catch{res.writeHead(500).end('Falta Jugar.html: ejecutá npm run build')}
}).listen(port,()=>{
 const urls=Object.values(networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>'http://'+i.address+':'+port)
 console.log('Abrí en el celular o la tablet, conectado al mismo wifi:\n'+urls.join('\n')+'\nCtrl + C para terminar.')
})
