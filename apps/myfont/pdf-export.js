export async function exportMarkedPdf(bytes, strokes, library=globalThis.PDFLib) {
  const doc=await library.PDFDocument.load(bytes);
  const color=library.rgb(.06,.05,.08);
  for (const [i,page] of doc.getPages().entries()) {
    const box=page.getCropBox();
    const coord=([x,y])=>({x:box.x+x*box.width,y:box.y+(1-y)*box.height});
    for (const stroke of strokes[i] || []) {
      const thickness=box.width*stroke.width;
      if(stroke.points.length===1){const {x,y}=coord(stroke.points[0]);page.drawCircle({x,y,size:thickness/2,color});}
      for(let j=1;j<stroke.points.length;j++){
        page.drawLine({start:coord(stroke.points[j-1]),end:coord(stroke.points[j]),thickness,color,lineCap:library.LineCapStyle.Round});
      }
    }
  }
  return doc.save();
}

export async function photosToPdf(photos, library=globalThis.PDFLib){
  const pdf=await library.PDFDocument.create();
  for(const photo of photos){
    const data=await photo.arrayBuffer();
    const im=photo.type==='image/png'?await pdf.embedPng(data):await pdf.embedJpg(data);
    const p=pdf.addPage(library.PageSizes.A4);
    const {width,height}=im.scaleToFit(p.getWidth(),p.getHeight());
    p.drawImage(im,{x:(p.getWidth()-width)/2,y:(p.getHeight()-height)/2,width,height});
  }
  return pdf.save();
}
