// Nominal dimensions in metres. A null value must never inherit another
// model's defaults or turn into zero. Only used for fixed-route line tracking.
const transbus = page => 'https://www.transbus.org/construc/'+page+'.html';
const local = page => 'https://tclyon.fr/'+page+'/';
const man = size => 'https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/datenblaetter/man-lions-city/en/man_lions_city_datenblatt_'+size+'-g_EN.pdf/_jcr_content/renditions/original./man_lions_city_datenblatt_'+size+'-g_EN.pdf';
const gasSources = {
  12:'https://www.ivecobus.com/france/-/media/IvecoBus/International/pdf/schede-tecniche-FR/Urbanway/URBANWAY-12-GNC-GSR.pdf?rev=-1',
  18:'https://www.ivecobus.com/france/-/media/IvecoBus/France/pdf/schede-tecniche/urbanway/FT-UBW-18m-GNC-GSR-001-2023.pdf?rev=-1',
};
const gas = [12,18].flatMap(size=>[3,4].map(tank=>({
  id:'urbanway-'+size+'-cng'+tank, name:'IVECO Urbanway '+size+' GNV · CNG'+tank, family:size===12?'Standard':'Articulé',
  equipment:'gas',energy:'GNV',length:size===12?12.09:18,width:2.5,height:tank===3?3.3:3.327,
  note:'Version GSR, réservoirs CNG'+tank+'. Vérifiez le type de réservoir sur la fiche du véhicule.',
  source:gasSources[size],network:local('urbanway-gnv'),
})));
export const tclModels = [
  {id:'hess-19dc',name:'HESS lighTram 19 DC',family:'Trolleybus',equipment:'trolley',energy:'Électrique',
   length:18.75,width:2.55,height:null,note:'Largeur indicative de la variante de Fribourg. Renseignez la hauteur du véhicule lyonnais selon la position des perches.',
   source:'https://www.hess-ag.ch/fileadmin/user_upload/Hess/Bus/lighTram/lighTram19/Flyer_lighTram/Flyer_lighTram19_DC_Fribourg_EN_Web.pdf',network:local('lightram19dc')},
  {id:'gx-337-elec',name:'Heuliez GX 337 Linium ELEC',family:'Standard',equipment:'electric',energy:'Électrique',
   length:12.06,width:2.55,height:3.35,note:'Série lyonnaise de 2021. Cotes de référence du GX 337 ELEC, à vérifier selon les équipements de toit.',
   source:transbus('heuliez_gx337elec'),network:local('gx337linium-e')},
  ...[12,18].map(size=>({
   id:'man-'+size+'g',name:'MAN Lion’s City '+size+' G',family:size===12?'Standard':'Articulé',equipment:'gas',energy:'Hybride GNV',
   length:size===12?12.185:18.06,width:2.55,height:3.295,note:'EfficientHybrid. La fiche MAN indique les dimensions maximales de la version G.',
   source:man(size),network:local('lionscity-12g-18g')})),
  ...gas,
  ...[12,18].map(size=>({
   id:'urbanway-'+size+'-diesel',name:'IVECO Urbanway '+size+' Diesel',family:size===12?'Standard':'Articulé',equipment:'diesel',energy:'Diesel',
   length:size===12?12:17.91,width:2.5,height:3.066,note:'Génération antérieure au GSR, avec climatisation.',
   source:transbus('iveco_urbanway'+size),network:local('iveco-urbanway')})),
  ...[false,true].map(long=>({
   id:long?'gx-137l':'gx-137',name:'Heuliez GX 137'+(long?' L':''),family:'Midibus',equipment:'diesel',energy:'Diesel',
   length:long?10.745:9.52,width:2.33,height:3.035,note:'Version diesel. Vérifiez la longueur de caisse avant de choisir la variante.',
   source:transbus('heuliez_gx137'),network:local('gx137')})),
  {id:'crossway-line',name:'IVECO Crossway Line NP 13',family:'Autocar',equipment:'gas',energy:'GNV',
   length:12.962,width:2.55,height:3.455,note:'Version Line à plancher haut. Le modèle LE possède un gabarit différent.',
   source:transbus('iveco_crossway-np'),network:local('le-crossway')},
  {id:'crossway-le',name:'IVECO Crossway LE Line NP 13',family:'Autocar',equipment:'gas',energy:'GNV',
   length:12.965,width:2.55,height:null,note:'Version à entrée basse. Plusieurs hauteurs sont publiées, vérifiez celle de votre car.',
   source:transbus('iveco_crossway-le'),network:local('le-crossway')},
  ...[12,18].map(size=>({
   id:'citelis-'+size,name:'Irisbus Citelis '+size,family:size===12?'Standard':'Articulé',equipment:'diesel',energy:'Diesel',
   length:size===12?11.99:null,width:2.5,height:null,note:size===12?'Hauteur avec accessoires à relever sur votre véhicule.':'Longueurs divergentes dans les sources. Renseignez la longueur et la hauteur réelles.',
   source:transbus('irisbus_citelis'+size),network:local('irisbus-citelis')})),
];
export const findTclModel = id => tclModels.find(model=>model.id===id);
export const modelType = model => model.family==='Autocar'?'coach':['Articulé','Trolleybus'].includes(model.family)?'articulated':'bus';
export function createTclProfile(model){
  return {type:modelType(model),name:model.name,modelId:model.id,fleetNumber:'',length:model.length,width:model.width,height:model.height,
    weight:null,axle:null,axles:null,speed:null,hazmat:false};
}
export function tclProfileError(vehicle){
  const model=findTclModel(vehicle.modelId);
  if(!model || vehicle.type!==modelType(model))return 'Référence de véhicule inconnue.';
  if(!vehicle.name?.trim()||vehicle.name.length>60)return 'Vérifiez le nom du véhicule.';
  if(typeof vehicle.fleetNumber!=='string'||vehicle.fleetNumber.length>16)return 'Vérifiez le numéro de parc.';
  for(const [key,title,max] of [['height','hauteur',10],['width','largeur',10],['length','longueur',50],['weight','masse totale',100],['axle','charge par essieu',40]]){
    const value=vehicle[key];
    if(value!==null && (!Number.isFinite(value)||value<=0||value>max))return 'Valeur de '+title+' invalide.';
  }
  if(vehicle.weight!==null&&vehicle.axle>vehicle.weight)return 'La charge par essieu dépasse la masse totale.';
  return '';
}
export function missingChecks(vehicle){
  return Object.entries({height:'hauteur',width:'largeur',length:'longueur',weight:'masse totale',axle:'charge par essieu'})
    .filter(([key])=>!Number.isFinite(vehicle[key])).map(([,label])=>label);
}
