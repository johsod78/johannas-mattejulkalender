(() => {
  const home=document.getElementById("home-view");
  const calendar=document.getElementById("calendar-view");
  const grid=document.getElementById("door-grid");
  const dialog=document.getElementById("door-dialog");
  let selectedCalendar="";
  const positions={
    lagstadiet:{
      1:[31.5,47.2],2:[68.8,15.5],3:[29.7,19.3],4:[67.5,48.2],5:[41.7,84],6:[13.1,46.5],
      7:[56.2,44.9],8:[93.5,33.8],9:[31.1,33.8],10:[56.3,62.8],11:[79.1,62.3],12:[9.1,63.4],
      13:[67.8,77],14:[24.8,61.4],15:[80.1,33.8],16:[67.7,35.8],17:[12.5,13.6],18:[45.7,27.5],
      19:[93.4,53.5],20:[81.4,14.5],21:[11.3,81],22:[11.7,31],23:[26.6,76],24:[40.8,63]
    },
    mellanstadiet:{
      1:[31.1,46.5],2:[68.5,15.5],3:[29.6,19.3],4:[80.2,33.8],5:[41.7,84],6:[13.1,46.5],
      7:[67.7,47.8],8:[79.2,62.3],9:[31.1,33.8],10:[56.2,44.5],11:[67.5,77],12:[9.1,63.4],
      13:[91.8,77],14:[24.8,61.4],15:[93.8,33.8],16:[67.7,35.8],17:[12.5,13.6],18:[45.7,27.5],
      19:[93.4,53.5],20:[81.4,14.5],21:[11.3,81],22:[11.7,31],23:[26.6,76],24:[40.8,63]
    }
  };
  const STORAGE_KEY="johannas-mattejulkalender-content-v1";
  let customContent={};
  function openContentDB(){
    return new Promise(function(resolve,reject){
      if(!window.indexedDB){reject(new Error("IndexedDB stöds inte i webbläsaren."));return;}
      const request=window.indexedDB.open("JohannasMattejulkalender",2);
      request.onupgradeneeded=function(){
        const db=request.result;
        if(!db.objectStoreNames.contains("drafts"))db.createObjectStore("drafts");
        if(!db.objectStoreNames.contains("doors"))db.createObjectStore("doors",{keyPath:"id"});
      };
      request.onsuccess=function(){resolve(request.result);};
      request.onerror=function(){reject(request.error||new Error("Kunde inte öppna webbläsarens databas."));};
      request.onblocked=function(){reject(new Error("Databasen är upptagen. Stäng andra kalenderflikar och försök igen."));};
    });
  }
  async function readSavedContent(){
    const db=await openContentDB();
    try{
      const records=await new Promise(function(resolve,reject){
        const tx=db.transaction("doors","readonly");
        const req=tx.objectStore("doors").getAll();
        req.onsuccess=function(){resolve(req.result||[]);};
        req.onerror=function(){reject(req.error);};
      });
      records.forEach(function(record){
        if(!customContent[record.calendar])customContent[record.calendar]={};
        customContent[record.calendar][record.day]=record.door;
      });
      if(db.objectStoreNames.contains("drafts")){
        const legacy=await new Promise(function(resolve,reject){
          const tx=db.transaction("drafts","readonly");
          const req=tx.objectStore("drafts").get("content");
          req.onsuccess=function(){resolve(req.result||null);};
          req.onerror=function(){reject(req.error);};
        });
        if(legacy && typeof legacy==="object"){
          for(const key of Object.keys(legacy)){
            if(!customContent[key])customContent[key]={};
            for(const day of Object.keys(legacy[key]||{})){
              if(!customContent[key][day]){
                customContent[key][day]=legacy[key][day];
                await writeSavedDoor(db,key,Number(day),legacy[key][day]);
              }
            }
          }
        }
      }
      try{
        const old=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
        for(const key of Object.keys(old)){
          for(const day of Object.keys(old[key]||{})){
            if(!customContent[key])customContent[key]={};
            if(!customContent[key][day]){
              customContent[key][day]=old[key][day];
              await writeSavedDoor(db,key,Number(day),old[key][day]);
            }
          }
        }
        localStorage.removeItem(STORAGE_KEY);
      }catch(ignore){}
    }finally{db.close();}
  }
  function writeSavedDoor(db,key,day,door){
    return new Promise(function(resolve,reject){
      const tx=db.transaction("doors","readwrite");
      tx.objectStore("doors").put({id:key+"-"+day,calendar:key,day:day,door:door});
      tx.oncomplete=resolve;
      tx.onerror=function(){reject(tx.error||new Error("Databasen kunde inte spara luckan."));};
      tx.onabort=function(){reject(tx.error||new Error("Sparningen avbröts."));};
    });
  }
  async function saveDoorToDB(key,day,door){
    const db=await openContentDB();
    try{await writeSavedDoor(db,key,day,door);}finally{db.close();}
  }
  const storageReady=readSavedContent().catch(function(error){
    window.calendarStorageError=error;
    console.error("Kalenderlagring:",error);
  });
  function getDoor(key,day){return (customContent[key]&&customContent[key][day])||window.CALENDAR_CONTENT[key].doors[day-1];}
  function showDoor(day){
    const door=getDoor(selectedCalendar,day);
    document.getElementById("dialog-date").textContent="LUCKA "+day+" • DECEMBER 2026";
    document.getElementById("dialog-title").textContent=door.title||"Dagens matteuppdrag";
    const content=document.getElementById("dialog-content");content.replaceChildren();
    (door.paragraphs||[]).forEach(function(t){const p=document.createElement("p");p.textContent=t;content.append(p);});
    if(door.image){const img=document.createElement("img");img.src=door.image;img.alt="Bild till matteuppgiften";img.className="door-task-image";content.append(img);}
    dialog.showModal();
  }
  function openCalendar(key){
    selectedCalendar=key;
    const data=window.CALENDAR_CONTENT[key];
    home.hidden=true;document.getElementById("editor-view").hidden=true;calendar.hidden=false;
    document.getElementById("calendar-title").textContent="Mattejulkalender";
    document.getElementById("calendar-description").textContent="";
    document.getElementById("calendar-eyebrow").textContent="";
    document.querySelector(".house-image").src=key==="lagstadiet"?"low_calendar.jpg":"mid_calendar_korrigerad.jpg";
    document.querySelector(".house-image").alt=key==="lagstadiet"?"Julby med 24 numrerade luckor för F–3":"Julby med 24 numrerade luckor för årskurs 4–6";
    grid.replaceChildren();
    Object.keys(positions[key]).forEach(function(n){
      const day=Number(n),p=positions[key][n],button=document.createElement("button");
      button.className="door";button.type="button";button.disabled=false;button.style.pointerEvents="auto";button.style.cursor="pointer";button.style.left=p[0]+"%";button.style.top=p[1]+"%";
      button.setAttribute("aria-label","Lucka "+day);
      button.addEventListener("click",function(){showDoor(day);});grid.append(button);
    });
  }
  document.querySelectorAll("[data-calendar]").forEach(function(button){
    button.addEventListener("click",async function(){await storageReady;openCalendar(button.getAttribute("data-calendar"));});
  });
  document.getElementById("back-home").addEventListener("click",function(){calendar.hidden=true;home.hidden=false;});
  document.getElementById("close-dialog").addEventListener("click",function(){dialog.close();});
  dialog.addEventListener("click",function(e){if(e.target===dialog)dialog.close();});
  const editCalendar=document.getElementById("edit-calendar");
  const editDoor=document.getElementById("edit-door");
  const editTitle=document.getElementById("edit-title");
  const editText=document.getElementById("edit-text");
  const editImage=document.getElementById("edit-image");
  const editPreview=document.getElementById("edit-preview");
  let pendingImage="";
  function loadEditorDoor(){
    const door=getDoor(editCalendar.value,Number(editDoor.value));
    editTitle.value=door.title||"";
    editText.value=(door.paragraphs||[]).join("\n");
    pendingImage=door.image||"";
    editPreview.hidden=!pendingImage;
    if(pendingImage)editPreview.src=pendingImage;
    editImage.value="";
  }
  function fillDoorChoices(){
    editDoor.replaceChildren();
    for(let n=1;n<=24;n++){const option=document.createElement("option");option.value=String(n);option.textContent="Lucka "+n;editDoor.append(option);}
    loadEditorDoor();
  }
  document.getElementById("open-editor").addEventListener("click",async function(){await storageReady;home.hidden=true;calendar.hidden=true;document.getElementById("editor-view").hidden=false;fillDoorChoices();});
  document.getElementById("editor-home").addEventListener("click",function(){document.getElementById("editor-view").hidden=true;home.hidden=false;});
  editCalendar.addEventListener("change",loadEditorDoor);editDoor.addEventListener("change",loadEditorDoor);
  editImage.addEventListener("change",function(){
    const file=editImage.files&&editImage.files[0];if(!file)return;
    const status=document.getElementById("editor-status");
    if(file.size>1500000){status.textContent="Bilden är större än 1,5 MB. Välj en mindre bild.";editImage.value="";return;}
    status.textContent="Bearbetar bilden …";
    const reader=new FileReader();
    reader.onload=function(){
      const source=new Image();
      source.onload=function(){
        const maxWidth=700,scale=Math.min(1,maxWidth/source.width);
        const canvas=document.createElement("canvas");
        canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);
        const ctx=canvas.getContext("2d");ctx.drawImage(source,0,0,canvas.width,canvas.height);
        pendingImage=canvas.toDataURL("image/jpeg",0.48);
        editPreview.src=pendingImage;editPreview.hidden=false;
        status.textContent="Bilden är klar. Den har anpassats för att ta mindre plats.";
      };
      source.onerror=function(){status.textContent="Bilden kunde inte läsas. Prova en annan bild.";};
      source.src=String(reader.result);
    };
    reader.onerror=function(){status.textContent="Bilden kunde inte läsas. Prova igen.";};
    reader.readAsDataURL(file);
  });
  document.getElementById("save-door").addEventListener("click",async function(){
    const key=editCalendar.value,day=Number(editDoor.value);
    const updated={title:editTitle.value.trim()||"Dagens matteuppdrag",paragraphs:editText.value.split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean),image:pendingImage};
    const status=document.getElementById("editor-status");
    status.textContent="Sparar lucka "+day+" …";
    try{
      await saveDoorToDB(key,day,updated);
      if(!customContent[key])customContent[key]={};
      customContent[key][day]=updated;
      status.textContent="Lucka "+day+" sparad på den här datorn.";
    }catch(error){
      console.error("Kunde inte spara luckan:",error);
      status.textContent="Sparningen misslyckades: "+(error&&error.message?error.message:"okänt fel")+". Prova att öppna kalendern i Chrome eller exportera innehållet.";
    }
  });
  document.getElementById("export-content").addEventListener("click",function(){
    const blob=new Blob([JSON.stringify(customContent,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="mina-mattejulkalender-uppgifter.json";link.click();URL.revokeObjectURL(url);
    document.getElementById("editor-status").textContent="Ditt innehåll har exporterats som en fil.";
  });
})();