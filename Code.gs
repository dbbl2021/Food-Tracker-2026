/*
 * Google Apps Script backend for Food & GI Tracker.
 * Create a Google Sheet, copy its ID into SPREADSHEET_ID, then deploy as a web app.
 */
const SPREADSHEET_ID = "PASTE_GOOGLE_SHEET_ID_HERE";
const ACCESS_KEY = "REPLACE_WITH_THE_SAME_LONG_RANDOM_SECRET";
const MAX_RECENT = 100;

function doGet(e) {
  const p = e.parameter || {};
  const callback = String(p.callback || "");
  let result;
  try {
    authorize_(p.key);
    const ss = spreadsheet_();
    const action = p.action || "recent";
    if (action === "foods") result = {ok:true, foods: readFoods_(ss)};
    else if (action === "recent") result = {ok:true, logs: readRecent_(ss)};
    else result = {ok:false, error:"Unknown action."};
  } catch(err) { result = {ok:false, error:String(err.message || err)}; }
  const json = JSON.stringify(result);
  if (callback && /^[A-Za-z_$][\w$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ");").setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || "{}");
    authorize_(body.key);
    const ss = spreadsheet_();
    if (body.action === "meal") saveMeal_(ss, body.items);
    else if (body.action === "symptom") saveSymptom_(ss, body);
    else throw new Error("Unknown action.");
    return ContentService.createTextOutput(JSON.stringify({ok:true})).setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ok:false,error:String(err.message || err)})).setMimeType(ContentService.MimeType.JSON);
  }
}

function authorize_(key) {
  if (!ACCESS_KEY || ACCESS_KEY.indexOf("REPLACE_") === 0 || key !== ACCESS_KEY) throw new Error("Unauthorized. Check the access key.");
}
function spreadsheet_() {
  if (!SPREADSHEET_ID || SPREADSHEET_ID.indexOf("PASTE_") === 0) throw new Error("Set SPREADSHEET_ID in Code.gs.");
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureSheets_(ss);
  return ss;
}
function ensureSheets_(ss) {
  const definitions = {
    Meals:["meal_id","timestamp"],
    MealItems:["meal_id","timestamp","food","gluten","lactose"],
    Symptoms:["symptom_id","timestamp","symptom","intensity"],
    Foods:["food","first_logged","last_logged","times_logged"]
  };
  Object.keys(definitions).forEach(name=>{
    let sh=ss.getSheetByName(name);
    if(!sh) sh=ss.insertSheet(name);
    if(sh.getLastRow()===0) sh.appendRow(definitions[name]);
  });
}
function saveMeal_(ss, items) {
  if(!Array.isArray(items) || !items.length || items.length>100) throw new Error("A meal must contain between 1 and 100 items.");
  const now=new Date(), mealId=Utilities.getUuid();
  const clean=items.map(i=>{
    const food=String(i.food||"").trim().replace(/\s+/g," ");
    const gluten=String(i.gluten||""), lactose=String(i.lactose||"");
    if(!food || food.length>150) throw new Error("Food names must be 1–150 characters.");
    if(!["Trace","Some","Most"].includes(gluten) || !["Trace","Some","Most"].includes(lactose)) throw new Error("Invalid gluten or lactose level.");
    return [mealId,now,food,gluten,lactose];
  });
  ss.getSheetByName("Meals").appendRow([mealId,now]);
  const sh=ss.getSheetByName("MealItems");
  sh.getRange(sh.getLastRow()+1,1,clean.length,5).setValues(clean);
  updateFoods_(ss, clean.map(r=>r[2]), now);
}
function saveSymptom_(ss, body) {
  const symptom=String(body.symptom||"");
  const intensity=Number(body.intensity);
  if(!["G","D","C"].includes(symptom)) throw new Error("Symptom must be G, D, or C.");
  if(!Number.isInteger(intensity)||intensity<1||intensity>5) throw new Error("Intensity must be 1–5.");
  ss.getSheetByName("Symptoms").appendRow([Utilities.getUuid(),new Date(),symptom,intensity]);
}
function updateFoods_(ss, names, now) {
  const sh=ss.getSheetByName("Foods"), last=sh.getLastRow();
  const rows=last>1?sh.getRange(2,1,last-1,4).getValues():[];
  const map=new Map();
  rows.forEach((r,i)=>map.set(String(r[0]).toLowerCase(),{row:i+2,count:Number(r[3])||0,first:r[1]}));
  const added=new Map();
  names.forEach(n=>added.set(n.toLowerCase(),n));
  added.forEach((name,key)=>{
    if(map.has(key)){
      const m=map.get(key); sh.getRange(m.row,3,1,2).setValues([[now,m.count+names.filter(n=>n.toLowerCase()===key).length]]);
    } else {
      sh.appendRow([name,now,now,names.filter(n=>n.toLowerCase()===key).length]);
    }
  });
}
function readFoods_(ss) {
  const sh=ss.getSheetByName("Foods"), last=sh.getLastRow();
  if(last<2) return [];
  return sh.getRange(2,1,last-1,1).getValues().flat().filter(String).sort((a,b)=>String(a).localeCompare(String(b)));
}
function readRecent_(ss) {
  const meals=ss.getSheetByName("Meals"), items=ss.getSheetByName("MealItems"), symptoms=ss.getSheetByName("Symptoms");
  const mealRows=meals.getLastRow()>1?meals.getRange(2,1,meals.getLastRow()-1,2).getValues():[];
  const itemRows=items.getLastRow()>1?items.getRange(2,1,items.getLastRow()-1,5).getValues():[];
  const byMeal={};
  itemRows.forEach(r=>{
    const id=String(r[0]); (byMeal[id]||(byMeal[id]=[])).push({food:r[2],gluten:r[3],lactose:r[4]});
  });
  const logs=mealRows.map(r=>({type:"meal",timestamp:new Date(r[1]).toISOString(),items:byMeal[String(r[0])]||[]}));
  const symptomRows=symptoms.getLastRow()>1?symptoms.getRange(2,1,symptoms.getLastRow()-1,4).getValues():[];
  symptomRows.forEach(r=>logs.push({type:"symptom",timestamp:new Date(r[1]).toISOString(),symptom:r[2],intensity:r[3]}));
  logs.sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp));
  return logs.slice(0,MAX_RECENT);
}
