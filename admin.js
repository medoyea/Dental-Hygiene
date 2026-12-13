import { supabase } from './supabase.js';

const savedLanguage=localStorage.getItem('siteLanguage');
let language=savedLanguage==='en'?'en':'ar';
let signedInUser=null;
let passwordRecoveryActive=false;
let savedFaqs=[];
let savedBlogs=[];
let savedDentists=[];
let savedVideos=[];
let savedPosters=[];
let savedUniversityLinks=[];
const formData=form=>Object.fromEntries(new FormData(form).entries());
const notice=document.querySelector('#adminNotice');
const t=(en,ar)=>language==='ar'?ar:en;
const loginPanel=document.querySelector('#adminLogin');
const loginForm=document.querySelector('#adminLoginForm');
const loginError=document.querySelector('#adminLoginError');
const resetPanel=document.querySelector('#adminPasswordReset');
const resetForm=document.querySelector('#adminPasswordResetForm');
const resetError=document.querySelector('#adminPasswordResetError');
const editorIntro=document.querySelector('.admin-intro');
const workspace=document.querySelector('.admin-layout');
const footnote=document.querySelector('.admin-footnote');
const signOutButton=document.querySelector('#adminSignOut');
const welcomeHeading=document.querySelector('#adminWelcome');

function adminDisplayName(user){return user?.user_metadata?.display_name?.trim()||user?.user_metadata?.full_name?.trim()||user?.email?.split('@')[0]||''}
function updateWelcome(){const name=adminDisplayName(signedInUser);welcomeHeading.textContent=language==='ar'?`مرحبًا بعودتك، ${name}`:`Welcome back ${name}`}

function notify(message){notice.textContent=message;window.setTimeout(()=>{notice.textContent=''},4000)}
function setSignedIn(user){
  signedInUser=passwordRecoveryActive?null:(user||null);
  loginPanel.hidden=!!signedInUser||passwordRecoveryActive;
  resetPanel.hidden=!passwordRecoveryActive;
  editorIntro.hidden=!signedInUser;
  workspace.hidden=!signedInUser;
  footnote.hidden=!signedInUser;
  signOutButton.hidden=!signedInUser;
  updateWelcome();
  if(signedInUser)renderSaved();
}
function renderList(selector,items,type){
  const root=document.querySelector(selector);root.replaceChildren();
  if(!items.length){const empty=document.createElement('div');empty.className='saved-empty';empty.textContent=t('Nothing added yet.','لا توجد إضافات حتى الآن.');root.append(empty);return}
  items.forEach(item=>{const row=document.createElement('div');row.className='saved-item';if(type==='poster'){const select=document.createElement('input');select.type='checkbox';select.className='poster-select';select.dataset.id=item.id;select.setAttribute('aria-label',t('Select poster image','حدد صورة الملصق'));row.append(select);if(item.image_url){const preview=document.createElement('img');preview.className='poster-list-thumbnail';preview.src=item.image_url;preview.alt='';preview.loading='lazy';row.append(preview)}}const title=document.createElement('span');title.className='saved-item-title';title.textContent=type==='poster'?t(item.group_id?'Grouped poster image':'Poster image',item.group_id?'صورة ضمن مجموعة':'صورة ملصق'):(language==='ar'?(item.title_ar||item.title_en):(item.title_en||item.title_ar));const remove=document.createElement('button');remove.type='button';remove.className='delete-item';remove.dataset.type=type;remove.dataset.id=item.id;remove.textContent=t('Delete','حذف');row.append(title,remove);root.append(row)})
}
function selectedPosterIds(){return [...document.querySelectorAll('#savedPosters .poster-select:checked')].flatMap(input=>input.dataset.ids.split(','))}
function updatePosterSelectionControls(){const ids=selectedPosterIds();const groupButton=document.querySelector('#groupSavedPosters');const ungroupButton=document.querySelector('#ungroupSavedPosters');const status=document.querySelector('#posterGroupSelectionStatus');groupButton.disabled=ids.length<2||ids.length>3;ungroupButton.disabled=!ids.some(id=>savedPosters.find(poster=>poster.id===id)?.group_id);status.textContent=ids.length?t(`${ids.length} poster image(s) selected. Select 2 or 3 to group them.`, `تم تحديد ${ids.length} صورة. اختر صورتين أو ثلاثًا لتجميعها.`):t('Select 2 or 3 uploaded images to group them.','حدد صورتين أو ثلاث صور مرفوعة لتجميعها.')}
function posterGroups(){const groups=new Map();savedPosters.forEach(poster=>{const key=poster.group_id||`single-${poster.id}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(poster)});return [...groups.values()].map(items=>items.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)))}
function renderPosterGroups(){const root=document.querySelector('#savedPosters');root.replaceChildren();const groups=posterGroups();if(!groups.length){const empty=document.createElement('div');empty.className='saved-empty';empty.textContent=t('Nothing added yet.','لا توجد إضافات حتى الآن.');root.append(empty);return}groups.forEach(items=>{const card=document.createElement('div');card.className='saved-poster-tile';const select=document.createElement('input');select.type='checkbox';select.className='poster-select';select.dataset.ids=items.map(item=>item.id).join(',');select.setAttribute('aria-label',t('Select this poster or grouped set','حدد هذا الملصق أو المجموعة'));const open=document.createElement('button');open.type='button';open.className='saved-poster-open';open.dataset.ids=select.dataset.ids;const preview=document.createElement('img');preview.src=items[0].image_url;preview.alt='';preview.loading='lazy';const count=document.createElement('span');count.className='saved-poster-count';count.textContent=t(items.length===1?'1 image':`${items.length} images`,items.length===1?'صورة واحدة':`${items.length} صور`);open.append(preview,count);card.append(select,open);root.append(card)})}
async function renderSaved(){
  const [faqResult,blogResult,dentistResult,videoResult,posterResult,universityLinkResult]=await Promise.all([
    supabase.from('faqs').select('id,question_en,question_ar,status').order('created_at',{ascending:false}),
    supabase.from('blogs').select('id,title_en,title_ar,status').order('created_at',{ascending:false}),
    supabase.from('dentists').select('id,clinic_name_en,clinic_name_ar,status').order('created_at',{ascending:false}),
    supabase.from('videos').select('id,title_en,title_ar,status').order('created_at',{ascending:false}),
    supabase.from('posters').select('id,title_en,title_ar,image_path,image_url,status,group_id,display_order,created_at').order('display_order').order('created_at',{ascending:false}),
    supabase.from('university_links').select('id,label_en,label_ar,status').order('display_order').order('created_at')
  ]);
  if(faqResult.error||blogResult.error||dentistResult.error){notify(t('Could not load content. Check that the FAQs, blogs, and dentists tables and policies are configured.','تعذّر تحميل المحتوى. تحقق من إعداد جداول الأسئلة والمقالات وأطباء الأسنان وسياسات الوصول.'));console.error(faqResult.error||blogResult.error||dentistResult.error);return}
  savedFaqs=faqResult.data;savedBlogs=blogResult.data;savedDentists=dentistResult.data;savedVideos=videoResult.error?[]:videoResult.data;savedPosters=posterResult.error?[]:posterResult.data;savedUniversityLinks=universityLinkResult.error?[]:universityLinkResult.data;
  if(videoResult.error)console.info('Videos are not available yet. Run supabase-video-schema.sql to enable them.',videoResult.error.message);
  if(posterResult.error||universityLinkResult.error)console.info('Poster or university link tables are not available yet. Run supabase-poster-links-schema.sql.',posterResult.error||universityLinkResult.error);
  document.querySelector('#faqCount').textContent=savedFaqs.length;document.querySelector('#blogCount').textContent=savedBlogs.length;
  document.querySelector('#dentistCount').textContent=savedDentists.length;document.querySelector('#videoCount').textContent=savedVideos.length;
  document.querySelector('#posterCount').textContent=savedPosters.length;document.querySelector('#universityLinkCount').textContent=savedUniversityLinks.length;
  renderList('#savedFaqs',savedFaqs.map(row=>({...row,title_en:row.question_en,title_ar:row.question_ar})),'faq');
  renderList('#savedBlogs',savedBlogs,'blog');
  renderList('#savedDentists',savedDentists.map(row=>({...row,title_en:row.clinic_name_en,title_ar:row.clinic_name_ar})),'dentist');
  renderList('#savedVideos',savedVideos,'video');
  renderPosterGroups();
  updatePosterSelectionControls();
  renderList('#savedUniversityLinks',savedUniversityLinks.map(row=>({...row,title_en:row.label_en,title_ar:row.label_ar})),'universityLink');
}
document.querySelector('#savedPosters').addEventListener('change',updatePosterSelectionControls);
document.querySelector('#savedPosters').addEventListener('click',event=>{const button=event.target.closest('.saved-poster-open');if(!button)return;const ids=new Set(button.dataset.ids.split(','));const items=posterGroups().find(group=>group.some(poster=>ids.has(poster.id)))||[];const dialog=document.querySelector('#savedPosterDialog');const heading=document.querySelector('#savedPosterDialogHeading');const imageGrid=document.querySelector('#savedPosterDialogImages');heading.textContent=items.length>1?t(`${items.length} versions of this poster`,`نسخ الملصق (${items.length})`):t('Poster image','صورة الملصق');imageGrid.replaceChildren();items.forEach((poster,index)=>{const figure=document.createElement('figure');figure.className='saved-poster-preview';const image=document.createElement('img');image.src=poster.image_url;image.alt=t(`Poster version ${index+1}`,`نسخة الملصق ${index+1}`);const caption=document.createElement('figcaption');caption.textContent=items.length>1?t(`Version ${index+1}`,`النسخة ${index+1}`):t('Poster image','صورة الملصق');const remove=document.createElement('button');remove.type='button';remove.className='delete-item';remove.dataset.type='poster';remove.dataset.id=poster.id;remove.textContent=t('Delete image','حذف الصورة');figure.append(image,caption,remove);imageGrid.append(figure)});dialog.showModal()});
document.querySelector('#adminLanguage').addEventListener('click',()=>window.setTimeout(updatePosterSelectionControls,0));
document.querySelector('#groupSavedPosters').addEventListener('click',async()=>{
  if(!signedInUser)return;const ids=selectedPosterIds();if(ids.length<2||ids.length>3){notify(t('Select two or three poster images first.','حدد صورتين أو ثلاث صور أولًا.'));return}
  const selected=new Set(ids);const selectedItems=savedPosters.filter(poster=>selected.has(poster.id));
  const oldGroups=new Set(selectedItems.map(poster=>poster.group_id).filter(Boolean));
  for(const groupId of oldGroups){const complete=savedPosters.filter(poster=>poster.group_id===groupId).every(poster=>selected.has(poster.id));if(!complete){notify(t('Select every image in an existing group before regrouping it.','حدد كل الصور في المجموعة الحالية قبل إعادة تجميعها.'));return}}
  const button=document.querySelector('#groupSavedPosters');button.disabled=true;const groupId=crypto.randomUUID();
  const {error}=await supabase.from('posters').update({group_id:groupId,display_order:Math.min(...selectedItems.map(poster=>poster.display_order||0))}).in('id',ids);
  if(error){console.error(error);notify(t('Could not group these images. Confirm the poster group_id column is set up in Supabase.','تعذّر تجميع الصور. تحقق من إعداد عمود group_id للملصقات في Supabase.'));updatePosterSelectionControls();return}
  await renderSaved();notify(t('Poster images grouped together.','تم تجميع صور الملصق معًا.'));
});
document.querySelector('#ungroupSavedPosters').addEventListener('click',async()=>{
  if(!signedInUser)return;const ids=selectedPosterIds().filter(id=>savedPosters.find(poster=>poster.id===id)?.group_id);if(!ids.length)return;
  const button=document.querySelector('#ungroupSavedPosters');button.disabled=true;
  const {error}=await supabase.from('posters').update({group_id:null}).in('id',ids);
  if(error){console.error(error);notify(t('Could not separate the selected images.','تعذّر فصل الصور المحددة.'));updatePosterSelectionControls();return}
  await renderSaved();notify(t('Selected images are now separate posters.','أصبحت الصور المحددة ملصقات منفصلة.'));
});
function openEditorPanel(name){const tab=[...document.querySelectorAll('.editor-tab')].find(item=>item.dataset.panel===name);const panel=document.querySelector(`[data-panel-content="${name}"]`);if(!tab||!panel)return;document.querySelectorAll('.editor-tab').forEach(item=>{const active=item===tab;item.classList.toggle('active',active);item.setAttribute('aria-selected',String(active))});document.querySelectorAll('[data-panel-content]').forEach(item=>{item.hidden=item!==panel});panel.querySelector('input,textarea')?.focus({preventScroll:true})}
document.querySelectorAll('.editor-tab').forEach(tab=>tab.addEventListener('click',event=>{event.preventDefault();openEditorPanel(tab.dataset.panel)}));
document.querySelector('#faqForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;const form=event.currentTarget;const data=formData(form);const button=form.querySelector('[type="submit"]');button.disabled=true;
  const keywords=value=>value.split(/[\n,،]/).map(item=>item.trim()).filter(Boolean);
  const {error}=await supabase.from('faqs').insert({question_en:data.title.trim(),question_ar:data.titleAr.trim(),keywords_en:keywords(data.tags),keywords_ar:keywords(data.tagsAr),replies:[{prompt_en:data.prompt.trim(),answer_en:data.answer.trim(),prompt_ar:data.promptAr.trim(),answer_ar:data.answerAr.trim()}],status:'published',created_by:signedInUser.id});
  button.disabled=false;if(error){console.error(error);notify(t('FAQ could not be saved. Check your table columns and RLS policies.','تعذّر حفظ السؤال. تحقق من أعمدة الجدول وسياسات الوصول.'));return}
  form.reset();await renderSaved();notify(t('FAQ published to the shared website.','نُشر السؤال على الموقع المشترك.'));
});
document.querySelector('#blogForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;const form=event.currentTarget;const data=formData(form);const button=form.querySelector('[type="submit"]');button.disabled=true;
  const {error}=await supabase.from('blogs').insert({title_en:data.title.trim(),title_ar:data.titleAr.trim(),author_en:data.author.trim(),author_ar:data.authorAr.trim(),category_en:data.category.trim(),category_ar:data.categoryAr.trim(),excerpt_en:data.desc.trim(),excerpt_ar:data.descAr.trim(),body_en:data.body.trim(),body_ar:data.bodyAr.trim(),read_time:'5 MIN READ',status:'published',created_by:signedInUser.id});
  button.disabled=false;if(error){console.error(error);notify(t('Blog could not be saved. Check your table columns and RLS policies.','تعذّر حفظ المقال. تحقق من أعمدة الجدول وسياسات الوصول.'));return}
  form.reset();await renderSaved();notify(t('Blog published to the shared website.','نُشر المقال على الموقع المشترك.'));
});
document.querySelector('#videoForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;const form=event.currentTarget,data=formData(form),button=form.querySelector('[type="submit"]');button.disabled=true;
  const validateHttpUrl=value=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:null}catch{return null}};
  const videoUrl=validateHttpUrl(data.videoUrl.trim()),thumbnailUrl=data.thumbnailUrl.trim()?validateHttpUrl(data.thumbnailUrl.trim()):null;
  if(!videoUrl|| (data.thumbnailUrl.trim()&&!thumbnailUrl)){button.disabled=false;notify(t('Enter valid http or https links for the video and thumbnail.','أدخل روابط صحيحة تبدأ بـ http أو https للفيديو وصورة الغلاف.'));return}
  const {error}=await supabase.from('videos').insert({title_en:data.videoTitleEn.trim(),title_ar:data.videoTitleAr.trim(),description_en:data.videoDescriptionEn.trim(),description_ar:data.videoDescriptionAr.trim(),category_en:data.videoCategoryEn.trim(),category_ar:data.videoCategoryAr.trim(),video_url:videoUrl,thumbnail_url:thumbnailUrl,status:data.videoStatus,created_by:signedInUser.id});button.disabled=false;
  if(error){console.error(error);notify(t('Video could not be saved. Run supabase-video-schema.sql in your Supabase SQL Editor first.','تعذّر حفظ الفيديو. شغّل ملف supabase-video-schema.sql في محرر SQL على Supabase أولًا.'));return}
  form.reset();await renderSaved();notify(t('Video saved to the website.','تم حفظ الفيديو على الموقع.'));
});
const posterForm=document.querySelector('#posterForm');
const posterFiles=posterForm.elements.posterImages;
const posterImageFiles=posterForm.elements.posterImageFiles;
const posterDropzone=document.querySelector('#posterDropzone');
const posterFileStatus=document.querySelector('#posterFileStatus');
const allowedPosterTypes=['image/jpeg','image/png','image/webp'];
const posterMimeByExtension={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
function isPosterImage(file){const extension=file.name.split('.').pop().toLowerCase();return allowedPosterTypes.includes(file.type)||Object.hasOwn(posterMimeByExtension,extension)}
let selectedPosterFiles=[];
function showPosterFileCount(){const count=selectedPosterFiles.length;const button=posterForm.querySelector('[type="submit"]');button.disabled=count===0;button.textContent=count?t(`Upload ${count} poster${count===1?'':'s'}`,`ارفع ${count} ملصقًا`):t('Upload posters','رفع الملصقات');posterFileStatus.textContent=count?t(`${count} image${count===1?'':'s'} selected. Click the upload button below to start.`,`تم اختيار ${count} صورة. اضغط زر الرفع أدناه للبدء.`):t('No poster images selected yet.','لم يتم اختيار صور للملصقات بعد.')}
document.querySelector('#adminLanguage').addEventListener('click',()=>window.setTimeout(showPosterFileCount,0));
document.querySelector('#choosePosterFolder').addEventListener('click',()=>posterFiles.click());
document.querySelector('#choosePosterFiles').addEventListener('click',()=>posterImageFiles.click());
const updateSelectedPosterFiles=event=>{selectedPosterFiles=[...event.currentTarget.files].filter(isPosterImage);showPosterFileCount()};
posterFiles.addEventListener('change',updateSelectedPosterFiles);posterImageFiles.addEventListener('change',updateSelectedPosterFiles);
posterDropzone.addEventListener('dragover',event=>{event.preventDefault();posterDropzone.classList.add('is-dragging')});
posterDropzone.addEventListener('dragleave',event=>{if(!posterDropzone.contains(event.relatedTarget))posterDropzone.classList.remove('is-dragging')});
async function filesFromDrop(dataTransfer){
  const readEntry=entry=>new Promise((resolve,reject)=>entry.file(resolve,reject));
  const readDirectory=async entry=>{const reader=entry.createReader();const entries=[];while(true){const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));if(!batch.length)break;entries.push(...batch)}return (await Promise.all(entries.map(entry=>entry.isFile?readEntry(entry):entry.isDirectory?readDirectory(entry):[]))).flat()};
  const entries=[...dataTransfer.items].map(item=>item.webkitGetAsEntry?.()).filter(Boolean);
  return entries.length?(await Promise.all(entries.map(entry=>entry.isFile?readEntry(entry):entry.isDirectory?readDirectory(entry):[]))).flat():[...dataTransfer.files];
}
posterDropzone.addEventListener('drop',async event=>{event.preventDefault();posterDropzone.classList.remove('is-dragging');const files=await filesFromDrop(event.dataTransfer);selectedPosterFiles=files.filter(isPosterImage);showPosterFileCount()});
posterForm.addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;const data=formData(posterForm),button=posterForm.querySelector('[type="submit"]');
  const files=selectedPosterFiles;
  if(!files.length){notify(t('Choose or drop a folder of poster images first.','اختر مجلد صور أو اسحبه إلى هنا أولًا.'));return}
  if(posterForm.elements.groupPosterPair.checked&&![2,3].includes(files.length)){notify(t('Select exactly two or three images to group them as versions.','اختر صورتين أو ثلاث صور لتجميعها كنسخ من ملصق واحد.'));return}
  if(files.some(file=>file.size>10*1024*1024)){notify(t('Every image must be no larger than 10 MB.','يجب ألا يتجاوز حجم أي صورة ١٠ ميجابايت.'));return}
  button.disabled=true;let uploaded=0;const failedFiles=[];let firstFailure='';const firstOrder=Number(data.posterOrder)||0;const groupId=posterForm.elements.groupPosterPair.checked?crypto.randomUUID():null;
  for(const [index,file] of files.entries()){
    posterFileStatus.textContent=t(`Uploading ${index+1} of ${files.length}: ${file.name}`,`جارٍ رفع ${index+1} من ${files.length}: ${file.name}`);
    try{
      const extension=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[file.type]||file.name.split('.').pop().toLowerCase();
      const contentType=file.type||posterMimeByExtension[extension];
      const imagePath=`${signedInUser.id}/${crypto.randomUUID()}.${extension}`;
      const {error:uploadError}=await supabase.storage.from('posters').upload(imagePath,file,{contentType,upsert:false});
      if(uploadError){console.error('Poster image upload failed:',file.name,uploadError);firstFailure||=`Storage upload: ${uploadError.message}`;failedFiles.push(file);continue}
      const imageUrl=supabase.storage.from('posters').getPublicUrl(imagePath).data.publicUrl;
      const {error}=await supabase.from('posters').insert({title_en:'',title_ar:'',description_en:data.posterDescriptionEn.trim(),description_ar:data.posterDescriptionAr.trim(),group_id:groupId,image_url:imageUrl,image_path:imagePath,display_order:firstOrder+(groupId?0:index),status:data.posterStatus,created_by:signedInUser.id});
      if(error){await supabase.storage.from('posters').remove([imagePath]);console.error('Poster details could not be saved:',file.name,error);firstFailure||=`Poster database insert: ${error.message}`;failedFiles.push(file);continue}
      uploaded++;
    }catch(error){console.error('Poster image upload threw an error:',file.name,error);firstFailure||=`${error.name||'Upload error'}: ${error.message||error}`;failedFiles.push(file)}
  }
  button.disabled=false;
  if(failedFiles.length){selectedPosterFiles=failedFiles;posterFiles.value='';posterImageFiles.value='';if(groupId)posterForm.elements.groupPosterPair.checked=false;showPosterFileCount();const summary=t(`${uploaded} uploaded; ${failedFiles.length} failed. The failed images are still selected so you can retry.`,`تم رفع ${uploaded} صورة وتعذّر رفع ${failedFiles.length}. الصور التي لم تُرفع ما زالت محددة ويمكنك إعادة المحاولة.`);posterFileStatus.textContent=`${summary}${firstFailure?` ${t('Details:','التفاصيل:')} ${firstFailure}`:''}`;await renderSaved();notify(`${t(`${uploaded} poster(s) uploaded; ${failedFiles.length} failed.`,`تم رفع ${uploaded} ملصق وتعذّر رفع ${failedFiles.length}.`)}${firstFailure?` ${firstFailure}`:''}`);return}
  posterForm.reset();selectedPosterFiles=[];showPosterFileCount();await renderSaved();notify(t(`${uploaded} poster(s) uploaded to the website.`,`تم رفع ${uploaded} ملصقًا إلى الموقع.`));
});
document.querySelector('#universityLinkForm').addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;const form=event.currentTarget,data=formData(form),button=form.querySelector('[type="submit"]');
  let url;try{url=new URL(data.universityUrl.trim());if(url.protocol!=='https:')throw new Error('HTTPS required')}catch{notify(t('Enter a valid university link beginning with https://.','أدخل رابطًا جامعيًا صحيحًا يبدأ بـ https://.'));return}
  button.disabled=true;
  const {error}=await supabase.from('university_links').insert({label_en:data.linkLabelEn.trim(),label_ar:data.linkLabelAr.trim(),url:url.href,display_order:Number(data.linkOrder)||0,status:data.linkStatus,created_by:signedInUser.id});button.disabled=false;
  if(error){console.error(error);notify(t('University link could not be saved. Run supabase-poster-links-schema.sql first.','تعذّر حفظ الرابط الجامعي. شغّل ملف supabase-poster-links-schema.sql أولًا.'));return}
  form.reset();await renderSaved();notify(t('University link saved to the footer.','تم حفظ الرابط الجامعي في التذييل.'));
});
const dentistForm=document.querySelector('#dentistForm');
const mapCoordinatesFromUrl=value=>{
  try{
    const url=new URL(value);
    const patterns=[/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/];
    for(const pattern of patterns){const match=url.href.match(pattern);if(match)return {latitude:Number(match[1]),longitude:Number(match[2])}}
    for(const key of ['q','query','destination','ll']){const value=url.searchParams.get(key);const match=value?.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);if(match)return {latitude:Number(match[1]),longitude:Number(match[2])}}
  }catch{}
  return null;
};
dentistForm.elements.mapsUrl.addEventListener('input',()=>{
  const point=mapCoordinatesFromUrl(dentistForm.elements.mapsUrl.value.trim());
  if(!point)return;
  const valid=Number.isFinite(point.latitude)&&Number.isFinite(point.longitude)&&Math.abs(point.latitude)<=90&&Math.abs(point.longitude)<=180;
  if(valid){dentistForm.elements.latitude.value=point.latitude;dentistForm.elements.longitude.value=point.longitude;document.querySelector('#mapCoordinateNote').textContent=t('Coordinates detected and filled from the map link.','تم العثور على الإحداثيات وتعبئتها من رابط الخريطة.')}
});
dentistForm.addEventListener('submit',async event=>{
  event.preventDefault();if(!signedInUser)return;
  const form=event.currentTarget,data=formData(form),button=form.querySelector('[type="submit"]');button.disabled=true;
  const services=value=>value.split(/[\n,،]/).map(item=>item.trim()).filter(Boolean);
  const clinic=data.clinicNameEn.trim();
  const baseSlug=clinic.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'clinic';
  const slug=`${baseSlug}-${crypto.randomUUID().slice(0,8)}`;
  const point=mapCoordinatesFromUrl(data.mapsUrl.trim());
  const latitude=data.latitude.trim()?Number(data.latitude):point?.latitude??null;
  const longitude=data.longitude.trim()?Number(data.longitude):point?.longitude??null;
  const listing={slug,clinic_name_en:clinic,clinic_name_ar:data.clinicNameAr.trim(),dentist_name_en:data.dentistNameEn.trim()||null,dentist_name_ar:data.dentistNameAr.trim()||null,area_en:data.areaEn.trim(),area_ar:data.areaAr.trim(),address_en:data.addressEn.trim()||null,address_ar:data.addressAr.trim()||null,description_en:data.descriptionEn.trim()||null,description_ar:data.descriptionAr.trim()||null,phone:data.phone.trim()||null,website_url:data.websiteUrl.trim()||null,maps_url:data.mapsUrl.trim(),latitude,longitude,services_en:services(data.servicesEn),services_ar:services(data.servicesAr),is_sponsored:form.elements.isSponsored.checked,status:data.status,verified_at:data.verifiedAt||null,created_by:signedInUser.id};
  if((latitude===null)!==(longitude===null)){button.disabled=false;notify(t('Enter both latitude and longitude, or leave both blank.','أدخل خط العرض وخط الطول معًا، أو اتركهما فارغين.'));return}
  const {error}=await supabase.from('dentists').insert(listing);button.disabled=false;
  if(error){console.error(error);notify(t('Dentist listing could not be saved. Check that the dentists table and its policies are installed.','تعذّر حفظ العيادة. تحقق من تثبيت جدول أطباء الأسنان وسياساته.'));return}
  form.reset();document.querySelector('#mapCoordinateNote').textContent=t('Coordinates will be extracted from supported Google Maps links, or you can enter them manually. Short links may not contain coordinates.','ستُستخرج الإحداثيات من روابط خرائط Google المدعومة، ويمكنك إدخالها يدويًا. قد لا تحتوي الروابط المختصرة على إحداثيات.');await renderSaved();notify(t('Dentist listing saved.','تم حفظ بيانات العيادة.'));
});
document.querySelector('.saved-card').addEventListener('click',async event=>{
  const button=event.target.closest('.delete-item');if(!button||!signedInUser)return;
  const type=button.dataset.type;const table={faq:'faqs',blog:'blogs',dentist:'dentists',video:'videos',poster:'posters',universityLink:'university_links'}[type];
  if(type==='poster'){const poster=savedPosters.find(item=>item.id===button.dataset.id);if(poster?.image_path){const {error:storageError}=await supabase.storage.from('posters').remove([poster.image_path]);if(storageError){console.error(storageError);notify(t('Poster image could not be removed from storage.','تعذّر حذف صورة الملصق من التخزين.'));return}}}
  const {error}=await supabase.from(table).delete().eq('id',button.dataset.id);if(error){console.error(error);notify(t('Entry could not be deleted.','تعذّر حذف المحتوى.'));return}
  if(type==='poster'&&button.closest('#savedPosterDialog'))document.querySelector('#savedPosterDialog').close();
  await renderSaved();notify(t('Entry deleted.','تم حذف المحتوى.'))
});
document.querySelector('#refreshList').addEventListener('click',renderSaved);
const translationFields={faq:{en:['title','tags','prompt','answer'],ar:['titleAr','tagsAr','promptAr','answerAr']},blog:{en:['title','category','desc','body'],ar:['titleAr','categoryAr','descAr','bodyAr']}};
document.querySelectorAll('.translate-button').forEach(button=>button.addEventListener('click',async()=>{
  if(!signedInUser)return;
  const form=button.closest('form');const kind=form.id==='faqForm'?'faq':'blog';const to=form.elements.translateTo.value;const from=to==='ar'?'en':'ar';
  const sourceNames=translationFields[kind][from],targetNames=translationFields[kind][to];
  const source=sourceNames.map(name=>form.elements[name].value.trim());
  if(source.every(value=>!value)){notify(t('Enter content in the source language first.','اكتب المحتوى باللغة المصدر أولًا.'));return}
  const indexes=source.map((value,index)=>value&& !form.elements[targetNames[index]].value.trim()?index:-1).filter(index=>index>=0);
  if(!indexes.length){notify(t('There are no empty fields to translate. Clear a target field to replace it.','لا توجد حقول فارغة للترجمة. امسح حقلًا لإعادة ترجمته.'));return}
  button.disabled=true;button.textContent=t('Translating…','جارٍ الترجمة…');
  try{
    const {data,error}=await supabase.functions.invoke('translate-content',{body:{texts:indexes.map(index=>source[index]),target_language:to}});
    if(error)throw error;
    if(!Array.isArray(data?.translations)||data.translations.length!==indexes.length)throw new Error('Unexpected translation response');
    data.translations.forEach((translated,index)=>{form.elements[targetNames[indexes[index]]].value=translated});
    notify(t('Translation filled in. Please review it before publishing.','اكتملت الترجمة. يُرجى مراجعتها قبل النشر.'));
  }catch(error){
    console.error('FAQ/blog translation failed',error);
    let detail=error?.message||'';
    if(error?.context instanceof Response){
      try{const payload=await error.context.clone().json();if(payload?.error)detail=payload.error}catch{}
      if(!detail)detail=`HTTP ${error.context.status}`;
    }
    const message=detail?`${t('Translation failed:','فشلت الترجمة:')} ${detail}`:t('Translation failed. Check the Supabase Edge Function logs.','فشلت الترجمة. تحقق من سجلات Edge Function في Supabase.');
    notify(message);
  }
  finally{button.disabled=false;button.textContent=t('Translate missing fields','ترجمة الحقول الفارغة')}
}));
document.querySelector('#adminLanguage').addEventListener('click',()=>{language=language==='ar'?'en':'ar';localStorage.setItem('siteLanguage',language);window.currentLanguage=language;applyLanguage();updateWelcome();if(signedInUser){renderList('#savedDentists',savedDentists.map(row=>({...row,title_en:row.clinic_name_en,title_ar:row.clinic_name_ar})),'dentist');renderList('#savedVideos',savedVideos,'video');renderPosterGroups();renderList('#savedUniversityLinks',savedUniversityLinks.map(row=>({...row,title_en:row.label_en,title_ar:row.label_ar})),'universityLink');updatePosterSelectionControls()}});
document.querySelector('#adminForgotPassword').addEventListener('click',async()=>{loginError.textContent='';const email=document.querySelector('#adminEmail').value.trim();if(!email){loginError.textContent=t('Enter your account email first.','أدخل البريد الإلكتروني لحسابك أولًا.');document.querySelector('#adminEmail').focus();return}const button=document.querySelector('#adminForgotPassword');button.disabled=true;const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/admin.html`});button.disabled=false;if(error){console.error(error);loginError.textContent=t('Could not send the reset email. Check the Supabase redirect URL settings and try again.','تعذّر إرسال رسالة إعادة التعيين. تحقق من إعدادات روابط إعادة التوجيه في Supabase وحاول مجددًا.');return}loginError.textContent=t('If that account exists, a password reset link is on its way. Check your inbox.','إذا كان الحساب موجودًا، فستصلك رسالة إعادة تعيين. تحقق من بريدك.');});
loginForm.addEventListener('submit',async event=>{event.preventDefault();loginError.textContent='';const data=formData(loginForm);const submit=loginForm.querySelector('[type="submit"]');submit.disabled=true;const {data:result,error}=await supabase.auth.signInWithPassword({email:data.email.trim(),password:data.password});submit.disabled=false;if(error){loginError.textContent=t('Sign-in failed. Check your email and password.','تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');return}loginForm.reset();setSignedIn(result.user)});
resetForm.addEventListener('submit',async event=>{event.preventDefault();resetError.textContent='';const data=formData(resetForm);if(data.password!==data.confirmPassword){resetError.textContent=t('The passwords do not match.','كلمتا المرور غير متطابقتين.');return}const submit=resetForm.querySelector('[type="submit"]');submit.disabled=true;const {error}=await supabase.auth.updateUser({password:data.password});submit.disabled=false;if(error){console.error(error);resetError.textContent=t('Could not update the password. The reset link may have expired; request a new one.','تعذّر تحديث كلمة المرور. ربما انتهت صلاحية الرابط؛ اطلب رابطًا جديدًا.');return}passwordRecoveryActive=false;resetForm.reset();await supabase.auth.signOut();setSignedIn(null);loginError.textContent=t('Password updated. Sign in with your new password.','تم تحديث كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.');});
signOutButton.addEventListener('click',async()=>{const {error}=await supabase.auth.signOut();if(error){notify(t('Could not sign out. Try again.','تعذّر تسجيل الخروج. حاول مرة أخرى.'));return}setSignedIn(null)});
function applyLanguage(){const arabic=language==='ar';document.documentElement.lang=language;document.documentElement.dir=arabic?'rtl':'ltr';document.title=arabic?'الإدارة · فمك يتحدث':'Admin · Your Mouth Speaks';document.querySelectorAll('[data-en][data-ar]').forEach(node=>{node.textContent=arabic?node.dataset.ar:node.dataset.en});document.querySelector('#adminLanguage').textContent=arabic?'English':'العربية';document.querySelectorAll('input[name],textarea[name]').forEach(field=>{const arabicPlaceholders={title:'اكتب العنوان بالإنجليزية',titleAr:'اكتب العنوان بالعربية',tags:'مثال: الأسنان، التفريش',tagsAr:'مثال: الأسنان، التفريش',prompt:'اكتب رسالة مقترحة بالإنجليزية',answer:'اكتب الإجابة بالإنجليزية',promptAr:'اكتب رسالة مقترحة بالعربية',answerAr:'اكتب الإجابة بالعربية',author:'اسم الطبيب بالإنجليزية',authorAr:'اسم الطبيب بالعربية',category:'مثال: صحة اللثة',categoryAr:'مثال: صحة اللثة',desc:'اكتب ملخصًا قصيرًا',descAr:'اكتب ملخصًا قصيرًا بالعربية',body:'اكتب المقال كاملًا',bodyAr:'اكتب المقال كاملًا بالعربية'};const englishPlaceholders={title:'Write the title in English',titleAr:'Write the title in Arabic',tags:'Example: teeth, brushing',tagsAr:'Example: teeth, brushing',prompt:'Write a suggested patient message',answer:'Write the answer in English',promptAr:'Write a suggested patient message in Arabic',answerAr:'Write the answer in Arabic',author:'Doctor’s name in English',authorAr:'Doctor’s name in Arabic',category:'Example: Gum health',categoryAr:'Example: Gum health',desc:'Write a short summary',descAr:'Write a short Arabic summary',body:'Write the full article',bodyAr:'Write the full article in Arabic'};const placeholders=arabic?arabicPlaceholders:englishPlaceholders;if(placeholders[field.name])field.placeholder=placeholders[field.name]});if(signedInUser){renderList('#savedFaqs',savedFaqs.map(row=>({...row,title_en:row.question_en,title_ar:row.question_ar})),'faq');renderList('#savedBlogs',savedBlogs,'blog')}}
window.currentLanguage=language;
applyLanguage();
supabase.auth.getSession().then(({data,error})=>{if(error){console.error(error);loginError.textContent=t('Could not check your session. Refresh and try again.','تعذّر التحقق من الجلسة. حدّث الصفحة وحاول مجددًا.');return}setSignedIn(data.session?.user||null)});
supabase.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){passwordRecoveryActive=true;setSignedIn(session?.user||null);return}if(event==='SIGNED_OUT')passwordRecoveryActive=false;if(!passwordRecoveryActive)setSignedIn(session?.user||null)});
