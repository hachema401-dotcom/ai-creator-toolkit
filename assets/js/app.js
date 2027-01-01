const promptStoreKey='aiCreatorToolkit.prompts.v2';
const assetStoreKey='aiCreatorToolkit.assets.v2';
const releaseStoreKey='aiCreatorToolkit.releases.v2';
const storeKey='aiCreatorToolkit.projects.v2';
const characterStoreKey='aiCreatorToolkit.characters.v2';
const episodeStoreKey='aiCreatorToolkit.episodes.v2';
let editingProjectId=null;
let editingEpisodeId=null;
let currentUser=null;
let syncQueue=Promise.resolve();
let syncRevision=0;
const workspaceStorageMap={
 projects:storeKey,
 characters:characterStoreKey,
 episodes:episodeStoreKey,
 scenes:'aiCreatorToolkit.scenes.v2',
 prompts:promptStoreKey,
 assets:assetStoreKey,
 releases:releaseStoreKey
};
const lastUserStorageKey='aiCreatorToolkit.lastUserId.v1';
const pendingSyncStorageKey='aiCreatorToolkit.pendingCloudSync.v1';
function readArray(key){return window.ToolkitStorage.readArray(key)}
function writeArray(key,items){
 const saved=window.ToolkitStorage.writeArray(key,items);
 if(saved&&currentUser)syncAllWorkspaceCollections();
 return saved;
}
function safeHttpUrl(value){if(!value)return '';try{const url=new URL(value,window.location.href);return ['http:','https:'].includes(url.protocol)?url.href:''}catch(error){return ''}}
function readEpisodes(){return readArray(episodeStoreKey)}
function writeEpisodes(items){return writeArray(episodeStoreKey,items)}
let editingCharacterId=null;
function readCharacters(){return readArray(characterStoreKey)}
function writeCharacters(items){return writeArray(characterStoreKey,items)}
function readProjects(){return readArray(storeKey)}
function writeProjects(items){return writeArray(storeKey,items)}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function goTo(page){document.querySelectorAll('.page').forEach(function(p){p.classList.remove('active')});document.querySelectorAll('.nav button').forEach(function(b){b.classList.toggle('active',b.dataset.page===page)});const target=document.getElementById('page-'+page);if(target)target.classList.add('active');document.getElementById('breadcrumb').textContent=page.charAt(0).toUpperCase()+page.slice(1);window.scrollTo({top:0,behavior:'smooth'});if(page==='dashboard')renderDashboard();if(page==='projects')renderProjects();if(page==='characters'){populateProjectOptions();renderCharacters()}if(page==='episodes'){populateEpisodeOptions();renderEpisodes()}if(page==='storyboard')renderStoryboard();if(page==='prompts')renderPrompts();if(page==='assets'){fillEpisodeSelect('assetEpisode',true);renderAssets();renderMediaLibrary()}if(page==='publishing'){fillEpisodeSelect('releaseEpisode',false);renderReleases()}if(page==='assistant')renderAssistantStatus()}
document.querySelectorAll('[data-page]').forEach(function(button){button.addEventListener('click',function(){goTo(button.dataset.page)})});
document.querySelectorAll('[data-go]').forEach(function(button){button.addEventListener('click',function(){goTo(button.dataset.go)})});
const form=document.getElementById('projectForm');
function resetProjectForm(){editingProjectId=null;document.getElementById('projectFormTitle').textContent='Create a project';document.getElementById('saveProject').textContent='Create project';document.getElementById('projectName').value='';document.getElementById('projectDescription').value=''}
function openProjectForm(project){resetProjectForm();if(project){editingProjectId=project.id;document.getElementById('projectFormTitle').textContent='Edit project';document.getElementById('saveProject').textContent='Update project';document.getElementById('projectName').value=project.name||'';document.getElementById('projectDescription').value=project.description||''}form.classList.remove('hidden');document.getElementById('projectName').focus()}
document.getElementById('showProjectForm').addEventListener('click',function(){openProjectForm(null)});
document.getElementById('cancelProject').addEventListener('click',function(){form.classList.add('hidden');resetProjectForm()});
document.getElementById('saveProject').addEventListener('click',function(){const name=document.getElementById('projectName').value.trim();const description=document.getElementById('projectDescription').value.trim();if(!name){document.getElementById('projectName').focus();return}const projects=readProjects();const index=projects.findIndex(function(p){return p.id===editingProjectId});if(index>=0){projects[index]=Object.assign({},projects[index],{name:name,description:description,updatedAt:new Date().toISOString()})}else{projects.unshift({id:Date.now().toString(),name:name,description:description,createdAt:new Date().toISOString()})}if(!writeProjects(projects))return;form.classList.add('hidden');resetProjectForm();renderProjects();renderDashboard();populateProjectOptions()});
function deleteProject(projectId){const project=readProjects().find(function(p){return p.id===projectId});if(!project)return;const episodes=readEpisodes().filter(function(ep){return ep.projectId===projectId});const episodeIds=new Set(episodes.map(function(ep){return ep.id}));const scenes=readStore('aiCreatorToolkit.scenes.v2');const removedScenes=scenes.filter(function(scene){return episodeIds.has(scene.episodeId)});const sceneIds=new Set(removedScenes.map(function(scene){return scene.id}));const dependent={characters:readCharacters().filter(function(ch){return ch.projectId===projectId}),episodes:episodes,scenes:removedScenes,assets:readStore('aiCreatorToolkit.assets.v2').filter(function(asset){return episodeIds.has(asset.episodeId)||sceneIds.has(asset.sceneId)}),releases:readStore('aiCreatorToolkit.releases.v2').filter(function(release){return episodeIds.has(release.episodeId)})};const count=Object.keys(dependent).reduce(function(total,key){return total+dependent[key].length},0);if(!window.confirm('Delete “'+project.name+'”? This will also delete '+count+' linked character, episode, scene, asset and release record(s). This cannot be undone. Export a backup first if you may need them.'))return;try{const mapping={projects:storeKey,characters:characterStoreKey,episodes:episodeStoreKey,scenes:'aiCreatorToolkit.scenes.v2',assets:'aiCreatorToolkit.assets.v2',releases:'aiCreatorToolkit.releases.v2'};const entries={};entries[mapping.projects]=readProjects().filter(function(p){return p.id!==projectId});entries[mapping.characters]=readCharacters().filter(function(ch){return ch.projectId!==projectId});entries[mapping.episodes]=readEpisodes().filter(function(ep){return ep.projectId!==projectId});entries[mapping.scenes]=scenes.filter(function(scene){return !episodeIds.has(scene.episodeId)});entries[mapping.assets]=readStore('aiCreatorToolkit.assets.v2').filter(function(asset){return !episodeIds.has(asset.episodeId)&&!sceneIds.has(asset.sceneId)});entries[mapping.releases]=readStore('aiCreatorToolkit.releases.v2').filter(function(release){return !episodeIds.has(release.episodeId)});window.ToolkitStorage.replaceArrays(entries);syncAllWorkspaceCollections();if(editingProjectId===projectId){form.classList.add('hidden');resetProjectForm()}renderProjects();renderDashboard();renderCharacters();renderEpisodes();renderStoryboard();renderAssets();renderReleases();populateProjectOptions()}catch(error){window.alert('The project could not be deleted safely. '+error.message)}}
function getProjectMetrics(projectId){const episodes=readEpisodes().filter(function(ep){return ep.projectId===projectId});const episodeIds=new Set(episodes.map(function(ep){return ep.id}));const scenes=readScenes().filter(function(scene){return episodeIds.has(scene.episodeId)});const assets=readStore(assetStoreKey).filter(function(asset){return episodeIds.has(asset.episodeId)||scenes.some(function(scene){return scene.id===asset.sceneId})});const published=episodes.filter(function(ep){return String(ep.status||'').toLowerCase()==='published'}).length;return {episodes:episodes.length,scenes:scenes.length,assets:assets.length,published:published,progress:episodes.length?Math.round(published/episodes.length*100):0}}
function renderProjects(){const projects=readProjects();const list=document.getElementById('projectList');if(!projects.length){list.innerHTML='<div class="module-placeholder" style="grid-column:1/-1"><div class="quick-icon">▦</div><h3>No projects yet</h3><p>Create your first project to start organizing your video ideas.</p><button class="secondary" id="emptyCreate">＋ Create project</button></div>';document.getElementById('emptyCreate').addEventListener('click',function(){openProjectForm(null)});return}list.innerHTML=projects.map(function(p){const metrics=getProjectMetrics(p.id);return '<article class="project-card"><h3>'+escapeHtml(p.name)+'</h3><p>'+escapeHtml(p.description||'No description added yet.')+'</p><div class="project-metrics"><span>'+metrics.episodes+' episodes</span><span>'+metrics.scenes+' scenes</span><span>'+metrics.assets+' assets</span></div><div class="project-progress"><div class="project-progress-label"><span>Episodes published</span><strong>'+metrics.published+'/'+metrics.episodes+' · '+metrics.progress+'%</strong></div><div class="project-progress-track" role="progressbar" aria-label="Published episodes" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+metrics.progress+'"><span style="width:'+metrics.progress+'%"></span></div></div><div class="card-actions"><button class="secondary" data-edit-project="'+escapeHtml(p.id)+'">Edit</button><button class="secondary" data-delete-project="'+escapeHtml(p.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-project]').forEach(function(button){button.addEventListener('click',function(){const project=readProjects().find(function(p){return p.id===button.dataset.editProject});if(project)openProjectForm(project)})});list.querySelectorAll('[data-delete-project]').forEach(function(button){button.addEventListener('click',function(){deleteProject(button.dataset.deleteProject)})})}
function getWorkflowAttention(){const projects=readProjects(),episodes=readEpisodes(),scenes=readScenes(),assets=readStore(assetStoreKey),releases=readStore(releaseStoreKey);const sceneEpisodeIds=new Set(scenes.map(function(scene){return scene.episodeId}));const missingScenes=episodes.filter(function(ep){return !sceneEpisodeIds.has(ep.id)}).length;const missingPrompts=scenes.filter(function(scene){return !String(scene.prompt||'').trim()}).length;const unfinishedAssets=assets.filter(function(asset){return !['approved','final'].includes(String(asset.status||'').toLowerCase())}).length;const unfinishedReleases=releases.filter(function(release){return !['published'].includes(String(release.status||'').toLowerCase())}).length;const items=[];if(!projects.length)items.push({label:'Create your first project',detail:'Start by giving your video idea a workspace.',page:'projects'});if(missingScenes)items.push({label:'Add storyboard scenes',detail:missingScenes+' episode'+(missingScenes===1?' has':'s have')+' no scenes yet.',page:'storyboard'});if(missingPrompts)items.push({label:'Complete scene prompts',detail:missingPrompts+' scene'+(missingPrompts===1?' needs':'s need')+' a generation prompt.',page:'storyboard'});if(unfinishedAssets)items.push({label:'Review production assets',detail:unfinishedAssets+' asset'+(unfinishedAssets===1?' is':'s are')+' not approved or final.',page:'assets'});if(unfinishedReleases)items.push({label:'Finish release preparation',detail:unfinishedReleases+' release'+(unfinishedReleases===1?' is':'s are')+' not published.',page:'publishing'});return items}
function renderWorkflowAttention(){const area=document.getElementById('workflowAttention');const items=getWorkflowAttention();if(!items.length){area.innerHTML='<div class="workflow-clear"><strong>Everything is up to date.</strong><p>No unfinished workflow steps were detected.</p></div>';return}area.innerHTML=items.map(function(item){return '<div class="workflow-item"><div><strong>'+escapeHtml(item.label)+'</strong><p>'+escapeHtml(item.detail)+'</p></div><button class="secondary" data-attention-go="'+escapeHtml(item.page)+'">Open</button></div>'}).join('');area.querySelectorAll('[data-attention-go]').forEach(function(button){button.addEventListener('click',function(){goTo(button.dataset.attentionGo)})})}
function renderDashboard(){const projects=readProjects();document.getElementById('projectCount').textContent=projects.length;document.getElementById('characterCount').textContent=readCharacters().length;document.getElementById('episodeCount').textContent=readEpisodes().length;document.getElementById('sceneCount').textContent=readScenes().length;document.getElementById('promptCount').textContent=readPrompts().length;document.getElementById('assetCount').textContent=readStore(assetStoreKey).length;renderWorkflowAttention();const area=document.getElementById('recentProjects');if(!projects.length){area.className='empty';area.innerHTML='<div class="empty-icon">✦</div><strong>Your workspace starts here</strong><p>Create a project to give your ideas a home.</p><button class="secondary" data-go="projects">Explore projects</button>';area.querySelector('[data-go]').addEventListener('click',function(){goTo('projects')});return}area.className='';area.innerHTML=projects.slice(0,4).map(function(p){return '<div class="activity-item"><span class="activity-dot"></span><div><strong>'+escapeHtml(p.name)+'</strong><small>'+escapeHtml(p.description||'Creative project')+'</small></div></div>'}).join('')}
function populateProjectOptions(){const select=document.getElementById('characterProject');const current=select.value;const projects=readProjects();select.innerHTML='<option value="">No project assigned</option>'+projects.map(function(p){return '<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</option>'}).join('');if(projects.some(function(p){return p.id===current}))select.value=current}
function resetCharacterForm(){editingCharacterId=null;document.getElementById('characterFormTitle').textContent='Create character';document.getElementById('saveCharacter').textContent='Save character';['characterName','characterRole','characterAppearance','characterPersonality'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('characterProject').value=''}
function openCharacterForm(character){populateProjectOptions();resetCharacterForm();if(character){editingCharacterId=character.id;document.getElementById('characterFormTitle').textContent='Edit character';document.getElementById('saveCharacter').textContent='Update character';document.getElementById('characterName').value=character.name||'';document.getElementById('characterRole').value=character.role||'';document.getElementById('characterAppearance').value=character.appearance||'';document.getElementById('characterPersonality').value=character.personality||'';document.getElementById('characterProject').value=character.projectId||''}document.getElementById('characterForm').classList.remove('hidden');document.getElementById('characterName').focus()}
document.getElementById('showCharacterForm').addEventListener('click',function(){openCharacterForm(null)});
document.getElementById('cancelCharacter').addEventListener('click',function(){document.getElementById('characterForm').classList.add('hidden');resetCharacterForm()});
document.getElementById('saveCharacter').addEventListener('click',function(){const name=document.getElementById('characterName').value.trim();if(!name){document.getElementById('characterName').focus();return}const characters=readCharacters();const record={id:editingCharacterId||Date.now().toString(),name:name,role:document.getElementById('characterRole').value.trim(),appearance:document.getElementById('characterAppearance').value.trim(),personality:document.getElementById('characterPersonality').value.trim(),projectId:document.getElementById('characterProject').value};const index=characters.findIndex(function(item){return item.id===editingCharacterId});if(index>=0)characters[index]=record;else characters.unshift(record);if(!writeCharacters(characters))return;document.getElementById('characterForm').classList.add('hidden');resetCharacterForm();renderCharacters();renderDashboard()});
function renderCharacters(){const characters=readCharacters();const projects=readProjects();const list=document.getElementById('characterList');if(!characters.length){list.innerHTML='<div class="module-placeholder" style="grid-column:1/-1"><div class="quick-icon">♙</div><h3>Your character library is empty</h3><p>Create your first character profile. You can reuse characters across your creative projects.</p><button class="secondary" id="emptyCharacterCreate">＋ Create character</button></div>';document.getElementById('emptyCharacterCreate').addEventListener('click',function(){openCharacterForm(null)});return}list.innerHTML=characters.map(function(ch){const project=projects.find(function(p){return p.id===ch.projectId});return '<article class="character-card"><h3>'+escapeHtml(ch.name)+'</h3><div class="character-meta">'+escapeHtml(ch.role||'Character')+' · '+escapeHtml(project?project.name:'Unassigned')+'</div><p><strong>Appearance:</strong> '+escapeHtml(ch.appearance||'Not added yet')+'</p><p><strong>Personality:</strong> '+escapeHtml(ch.personality||'Not added yet')+'</p><div class="card-actions"><button class="secondary" data-edit-character="'+escapeHtml(ch.id)+'">Edit</button><button class="secondary" data-delete-character="'+escapeHtml(ch.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-character]').forEach(function(button){button.addEventListener('click',function(){const item=readCharacters().find(function(ch){return ch.id===button.dataset.editCharacter});if(item)openCharacterForm(item)})});list.querySelectorAll('[data-delete-character]').forEach(function(button){button.addEventListener('click',function(){const item=readCharacters().find(function(ch){return ch.id===button.dataset.deleteCharacter});if(!item||!window.confirm('Delete '+item.name+'? This cannot be undone.'))return;if(!writeCharacters(readCharacters().filter(function(ch){return ch.id!==item.id})))return;renderCharacters();renderDashboard()})})}
function populateEpisodeOptions(){const projectSelect=document.getElementById('episodeProject');const characterSelect=document.getElementById('episodeCharacter');const currentProject=projectSelect.value;const currentCharacter=characterSelect.value;const projects=readProjects();const characters=readCharacters();projectSelect.innerHTML='<option value="">Choose a project</option>'+projects.map(function(p){return '<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</option>'}).join('');characterSelect.innerHTML='<option value="">No character selected</option>'+characters.map(function(ch){return '<option value="'+escapeHtml(ch.id)+'">'+escapeHtml(ch.name)+'</option>'}).join('');if(projects.some(function(p){return p.id===currentProject}))projectSelect.value=currentProject;if(characters.some(function(ch){return ch.id===currentCharacter}))characterSelect.value=currentCharacter}
function resetEpisodeForm(){editingEpisodeId=null;document.getElementById('episodeFormTitle').textContent='Create episode';document.getElementById('saveEpisode').textContent='Save episode';['episodeTitle','episodeNumber','episodeHook','episodeStory','episodeEnding'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('episodeProject').value='';document.getElementById('episodeCharacter').value='';document.getElementById('episodeStatus').value='Idea'}
function openEpisodeForm(episode){populateEpisodeOptions();resetEpisodeForm();if(episode){editingEpisodeId=episode.id;document.getElementById('episodeFormTitle').textContent='Edit episode';document.getElementById('saveEpisode').textContent='Update episode';document.getElementById('episodeTitle').value=episode.title||'';document.getElementById('episodeNumber').value=episode.number||'';document.getElementById('episodeProject').value=episode.projectId||'';document.getElementById('episodeCharacter').value=episode.characterId||'';document.getElementById('episodeHook').value=episode.hook||'';document.getElementById('episodeStory').value=episode.story||'';document.getElementById('episodeEnding').value=episode.ending||'';document.getElementById('episodeStatus').value=episode.status||'Idea'}document.getElementById('episodeForm').classList.remove('hidden');document.getElementById('episodeTitle').focus()}
document.getElementById('showEpisodeForm').addEventListener('click',function(){populateEpisodeOptions();if(!readProjects().length){window.alert('Create a project first, then you can add episodes to it.');goTo('projects');return}openEpisodeForm(null)});
document.getElementById('cancelEpisode').addEventListener('click',function(){document.getElementById('episodeForm').classList.add('hidden');resetEpisodeForm()});
document.getElementById('saveEpisode').addEventListener('click',function(){const title=document.getElementById('episodeTitle').value.trim();const projectId=document.getElementById('episodeProject').value;if(!title){document.getElementById('episodeTitle').focus();return}if(!projectId){document.getElementById('episodeProject').focus();return}const episodes=readEpisodes();const record={id:editingEpisodeId||Date.now().toString(),title:title,number:document.getElementById('episodeNumber').value,projectId:projectId,characterId:document.getElementById('episodeCharacter').value,hook:document.getElementById('episodeHook').value.trim(),story:document.getElementById('episodeStory').value.trim(),ending:document.getElementById('episodeEnding').value.trim(),status:document.getElementById('episodeStatus').value};const index=episodes.findIndex(function(item){return item.id===editingEpisodeId});if(index>=0)episodes[index]=record;else episodes.unshift(record);if(!writeEpisodes(episodes))return;document.getElementById('episodeForm').classList.add('hidden');resetEpisodeForm();renderEpisodes();renderDashboard()});
function deleteEpisode(episodeId){const episode=readEpisodes().find(function(ep){return ep.id===episodeId});if(!episode)return;const scenes=readScenes().filter(function(scene){return scene.episodeId===episodeId});const sceneIds=new Set(scenes.map(function(scene){return scene.id}));const assets=readStore('aiCreatorToolkit.assets.v2').filter(function(asset){return asset.episodeId===episodeId||sceneIds.has(asset.sceneId)});const releases=readStore('aiCreatorToolkit.releases.v2').filter(function(release){return release.episodeId===episodeId});const total=scenes.length+assets.length+releases.length;if(!window.confirm('Delete “'+episode.title+'”? This will also delete '+total+' linked scene, asset and release record(s). This cannot be undone.'))return;try{window.ToolkitStorage.replaceArrays({[episodeStoreKey]:readEpisodes().filter(function(ep){return ep.id!==episodeId}),[sceneStoreKey]:readScenes().filter(function(scene){return scene.episodeId!==episodeId}),[assetStoreKey]:readStore(assetStoreKey).filter(function(asset){return asset.episodeId!==episodeId&&!sceneIds.has(asset.sceneId)}),[releaseStoreKey]:readStore(releaseStoreKey).filter(function(release){return release.episodeId!==episodeId})});syncAllWorkspaceCollections();renderEpisodes();renderDashboard();renderStoryboard();renderAssets();renderReleases();populateSceneEpisodes();fillEpisodeSelect('assetEpisode',true);fillEpisodeSelect('releaseEpisode',false)}catch(error){window.alert('The episode could not be deleted safely. '+error.message)}}
function renderEpisodes(){const episodes=readEpisodes();const projects=readProjects();const characters=readCharacters();const list=document.getElementById('episodeList');if(!episodes.length){list.innerHTML='<div class="module-placeholder" style="grid-column:1/-1"><div class="quick-icon">▤</div><h3>No episodes yet</h3><p>Create a project first, then add your first episode to it.</p><button class="secondary" id="emptyEpisodeCreate">＋ Create episode</button></div>';document.getElementById('emptyEpisodeCreate').addEventListener('click',function(){if(!readProjects().length){goTo('projects');return}openEpisodeForm(null)});return}list.innerHTML=episodes.map(function(ep){const project=projects.find(function(p){return p.id===ep.projectId});const character=characters.find(function(ch){return ch.id===ep.characterId});return '<article class="episode-card"><h3>'+(ep.number?'Episode '+escapeHtml(ep.number)+' · ':'')+escapeHtml(ep.title)+'</h3><div class="episode-meta">'+escapeHtml(project?project.name:'Project unavailable')+(character?' · '+escapeHtml(character.name):'')+'</div><span class="episode-status">'+escapeHtml(ep.status||'Idea')+'</span><p><strong>Hook:</strong> '+escapeHtml(ep.hook||'Not added yet')+'</p><p><strong>Story:</strong> '+escapeHtml(ep.story||'Not added yet')+'</p><p><strong>Ending:</strong> '+escapeHtml(ep.ending||'Not added yet')+'</p><div class="card-actions"><button class="secondary" data-edit-episode="'+escapeHtml(ep.id)+'">Edit</button><button class="secondary" data-delete-episode="'+escapeHtml(ep.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-episode]').forEach(function(button){button.addEventListener('click',function(){const item=readEpisodes().find(function(ep){return ep.id===button.dataset.editEpisode});if(item)openEpisodeForm(item)})});list.querySelectorAll('[data-delete-episode]').forEach(function(button){button.addEventListener('click',function(){deleteEpisode(button.dataset.deleteEpisode)})})}

const sceneStoreKey='aiCreatorToolkit.scenes.v2';
let editingSceneId=null;
function readScenes(){return readArray(sceneStoreKey)}
function writeScenes(items){return writeArray(sceneStoreKey,items)}
function populateSceneEpisodes(){const select=document.getElementById('sceneEpisode');const current=select.value;const episodes=readEpisodes();const projects=readProjects();select.innerHTML='<option value="">Choose an episode</option>'+episodes.map(function(ep){const project=projects.find(function(p){return p.id===ep.projectId});return '<option value="'+escapeHtml(ep.id)+'">'+escapeHtml(ep.title)+(project?' — '+escapeHtml(project.name):'')+'</option>'}).join('');if(episodes.some(function(ep){return ep.id===current}))select.value=current}
function resetSceneForm(){editingSceneId=null;document.getElementById('sceneFormTitle').textContent='Create scene';document.getElementById('saveScene').textContent='Save scene';['sceneNumber','sceneTitle','sceneVisual','sceneAction','sceneCamera','sceneDialogue','sceneDuration','scenePrompt'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('sceneEpisode').value='';document.getElementById('sceneShot').value='Wide shot'}
function openSceneForm(scene){populateSceneEpisodes();resetSceneForm();if(scene){editingSceneId=scene.id;document.getElementById('sceneFormTitle').textContent='Edit scene';document.getElementById('saveScene').textContent='Update scene';document.getElementById('sceneEpisode').value=scene.episodeId||'';document.getElementById('sceneNumber').value=scene.number||'';document.getElementById('sceneTitle').value=scene.title||'';document.getElementById('sceneShot').value=scene.shot||'Wide shot';document.getElementById('sceneVisual').value=scene.visual||'';document.getElementById('sceneAction').value=scene.action||'';document.getElementById('sceneCamera').value=scene.camera||'';document.getElementById('sceneDialogue').value=scene.dialogue||'';document.getElementById('sceneDuration').value=scene.duration||'';document.getElementById('scenePrompt').value=scene.prompt||''}document.getElementById('sceneForm').classList.remove('hidden');document.getElementById('sceneEpisode').focus()}
document.getElementById('showSceneForm').addEventListener('click',function(){if(!readEpisodes().length){window.alert('Create an episode first, then you can add storyboard scenes.');goTo('episodes');return}openSceneForm(null)});
document.getElementById('cancelScene').addEventListener('click',function(){document.getElementById('sceneForm').classList.add('hidden');resetSceneForm()});
document.getElementById('saveScene').addEventListener('click',function(){const episodeId=document.getElementById('sceneEpisode').value;const number=Number(document.getElementById('sceneNumber').value);if(!episodeId){document.getElementById('sceneEpisode').focus();return}if(!number||number<1||number>999){document.getElementById('sceneNumber').focus();return}const scenes=readScenes();const record={id:editingSceneId||Date.now().toString(),episodeId:episodeId,number:number,title:document.getElementById('sceneTitle').value.trim(),shot:document.getElementById('sceneShot').value,visual:document.getElementById('sceneVisual').value.trim(),action:document.getElementById('sceneAction').value.trim(),camera:document.getElementById('sceneCamera').value.trim(),dialogue:document.getElementById('sceneDialogue').value.trim(),duration:document.getElementById('sceneDuration').value,prompt:document.getElementById('scenePrompt').value.trim()};const duplicate=scenes.find(function(s){return s.episodeId===episodeId&&Number(s.number)===number&&s.id!==editingSceneId});if(duplicate){window.alert('That scene number is already used in this episode. Choose another number.');document.getElementById('sceneNumber').focus();return}const index=scenes.findIndex(function(s){return s.id===editingSceneId});if(index>=0)scenes[index]=record;else scenes.push(record);if(!writeScenes(scenes))return;document.getElementById('sceneForm').classList.add('hidden');resetSceneForm();renderStoryboard()});
function deleteScene(sceneId){const scene=readScenes().find(function(item){return item.id===sceneId});if(!scene)return;const linkedAssets=readStore('aiCreatorToolkit.assets.v2').filter(function(asset){return asset.sceneId===sceneId});if(!window.confirm('Delete scene '+scene.number+'? This will also delete '+linkedAssets.length+' linked asset record(s). This cannot be undone.'))return;try{window.ToolkitStorage.replaceArrays({[sceneStoreKey]:readScenes().filter(function(item){return item.id!==sceneId}),[assetStoreKey]:readStore(assetStoreKey).filter(function(asset){return asset.sceneId!==sceneId})});syncAllWorkspaceCollections();renderStoryboard();renderAssets()}catch(error){window.alert('The scene could not be deleted safely. '+error.message)}}
function renderStoryboard(){const scenes=readScenes();const episodes=readEpisodes();const projects=readProjects();const list=document.getElementById('storyboardList');if(!scenes.length){list.innerHTML='<div class="module-placeholder"><div class="quick-icon">▧</div><h3>No scenes yet</h3><p>Create an episode first, then add scenes to map out its visuals, camera work and prompts.</p><button class="secondary" id="emptySceneCreate">＋ Add first scene</button></div>';document.getElementById('emptySceneCreate').addEventListener('click',function(){if(!readEpisodes().length){goTo('episodes');return}openSceneForm(null)});return}const ordered=scenes.slice().sort(function(a,b){const ea=episodes.find(function(ep){return ep.id===a.episodeId});const eb=episodes.find(function(ep){return ep.id===b.episodeId});return (ea?ea.title:'').localeCompare(eb?eb.title:'')||Number(a.number)-Number(b.number)});list.innerHTML=ordered.map(function(scene){const episode=episodes.find(function(ep){return ep.id===scene.episodeId});const project=episode&&projects.find(function(p){return p.id===episode.projectId});return '<article class="scene-card"><h3>Scene '+escapeHtml(scene.number)+(scene.title?' · '+escapeHtml(scene.title):'')+'</h3><div class="scene-meta">'+escapeHtml(episode?episode.title:'Episode unavailable')+(project?' · '+escapeHtml(project.name):'')+' · '+escapeHtml(scene.shot||'Shot not set')+(scene.duration?' · '+escapeHtml(scene.duration)+' sec':'')+'</div><p><strong>Visual:</strong> '+escapeHtml(scene.visual||'Not added')+'</p><p><strong>Action:</strong> '+escapeHtml(scene.action||'Not added')+'</p><p><strong>Camera:</strong> '+escapeHtml(scene.camera||'Not added')+'</p><p><strong>Dialogue / audio:</strong> '+escapeHtml(scene.dialogue||'Not added')+'</p>'+(scene.prompt?'<div class="scene-prompt"><strong>GENERATION PROMPT</strong><p>'+escapeHtml(scene.prompt)+'</p></div>':'')+'<div class="card-actions"><button class="secondary" data-edit-scene="'+escapeHtml(scene.id)+'">Edit</button><button class="secondary" data-delete-scene="'+escapeHtml(scene.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-scene]').forEach(function(button){button.addEventListener('click',function(){const item=readScenes().find(function(s){return s.id===button.dataset.editScene});if(item)openSceneForm(item)})});list.querySelectorAll('[data-delete-scene]').forEach(function(button){button.addEventListener('click',function(){deleteScene(button.dataset.deleteScene)})})}

renderProjects();renderDashboard();renderCharacters();renderEpisodes();
renderStoryboard();

let editingPromptId=null;
function readPrompts(){return readArray(promptStoreKey)}
function writePrompts(items){return writeArray(promptStoreKey,items)}
function resetPromptForm(){editingPromptId=null;document.getElementById('promptFormTitle').textContent='Create prompt';document.getElementById('savePrompt').textContent='Save prompt';['promptTitle','promptBody','promptNotes'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('promptCategory').value='Video generation'}
function openPromptForm(prompt){resetPromptForm();if(prompt){editingPromptId=prompt.id;document.getElementById('promptFormTitle').textContent='Edit prompt';document.getElementById('savePrompt').textContent='Update prompt';document.getElementById('promptTitle').value=prompt.title||'';document.getElementById('promptCategory').value=prompt.category||'Other';document.getElementById('promptBody').value=prompt.body||'';document.getElementById('promptNotes').value=prompt.notes||''}document.getElementById('promptForm').classList.remove('hidden');document.getElementById('promptTitle').focus()}
document.getElementById('showPromptForm').addEventListener('click',function(){openPromptForm(null)});
document.getElementById('cancelPrompt').addEventListener('click',function(){document.getElementById('promptForm').classList.add('hidden');resetPromptForm()});
document.getElementById('savePrompt').addEventListener('click',function(){const title=document.getElementById('promptTitle').value.trim();const body=document.getElementById('promptBody').value.trim();if(!title){document.getElementById('promptTitle').focus();return}if(!body){document.getElementById('promptBody').focus();return}const prompts=readPrompts();const record={id:editingPromptId||Date.now().toString(),title:title,category:document.getElementById('promptCategory').value,body:body,notes:document.getElementById('promptNotes').value.trim(),updatedAt:new Date().toISOString()};const index=prompts.findIndex(function(p){return p.id===editingPromptId});if(index>=0)prompts[index]=record;else prompts.unshift(record);if(!writePrompts(prompts))return;document.getElementById('promptForm').classList.add('hidden');resetPromptForm();renderPrompts()});
document.getElementById('promptSearch').addEventListener('input',renderPrompts);
document.getElementById('promptFilter').addEventListener('change',renderPrompts);
function renderPrompts(){const prompts=readPrompts();const query=document.getElementById('promptSearch').value.trim().toLowerCase();const category=document.getElementById('promptFilter').value;const filtered=prompts.filter(function(p){return (!query||[p.title,p.category,p.body,p.notes].join(' ').toLowerCase().includes(query))&&(!category||p.category===category)});document.getElementById('promptSummary').textContent=filtered.length+' of '+prompts.length+' saved prompts';const list=document.getElementById('promptList');if(!filtered.length){list.innerHTML='<div class="module-placeholder" style="grid-column:1/-1"><div class="quick-icon">✧</div><h3>'+(prompts.length?'No matching prompts':'Your prompt library is empty')+'</h3><p>'+(prompts.length?'Try another search or category.':'Save your first prompt to start building a reusable creative library.')+'</p>'+(prompts.length?'':'<button class="secondary" id="emptyPromptCreate">＋ Create prompt</button>')+'</div>';const create=document.getElementById('emptyPromptCreate');if(create)create.addEventListener('click',function(){openPromptForm(null)});return}list.innerHTML=filtered.map(function(p){return '<article class="prompt-card"><span class="prompt-category">'+escapeHtml(p.category||'Other')+'</span><h3>'+escapeHtml(p.title)+'</h3><div class="prompt-text">'+escapeHtml(p.body)+'</div>'+(p.notes?'<p><strong>Notes:</strong> '+escapeHtml(p.notes)+'</p>':'')+'<div class="card-actions"><button class="secondary" data-copy-prompt="'+escapeHtml(p.id)+'">Copy</button><button class="secondary" data-edit-prompt="'+escapeHtml(p.id)+'">Edit</button><button class="secondary" data-delete-prompt="'+escapeHtml(p.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-copy-prompt]').forEach(function(button){button.addEventListener('click',function(){const item=readPrompts().find(function(p){return p.id===button.dataset.copyPrompt});if(!item)return;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(item.body).then(function(){button.textContent='Copied!';setTimeout(function(){button.textContent='Copy'},1400)}).catch(function(){window.prompt('Copy your prompt:',item.body)})}else{window.prompt('Copy your prompt:',item.body)}})});list.querySelectorAll('[data-edit-prompt]').forEach(function(button){button.addEventListener('click',function(){const item=readPrompts().find(function(p){return p.id===button.dataset.editPrompt});if(item)openPromptForm(item)})});list.querySelectorAll('[data-delete-prompt]').forEach(function(button){button.addEventListener('click',function(){const item=readPrompts().find(function(p){return p.id===button.dataset.deletePrompt});if(!item||!window.confirm('Delete this prompt? This cannot be undone.'))return;if(!writePrompts(readPrompts().filter(function(p){return p.id!==item.id})))return;renderPrompts()})})}
function downloadPromptFile(filename,mime,data){const blob=new Blob([data],{type:mime});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url)}
document.getElementById('exportPromptsJson').addEventListener('click',function(){const prompts=readPrompts();if(!prompts.length){window.alert('Save a prompt before exporting.');return}downloadPromptFile('ai-creator-toolkit-prompts.json','application/json;charset=utf-8',JSON.stringify(prompts,null,2))});
document.getElementById('exportPromptsText').addEventListener('click',function(){const prompts=readPrompts();if(!prompts.length){window.alert('Save a prompt before exporting.');return}const output=prompts.map(function(p){return 'TITLE: '+p.title+'\nCATEGORY: '+p.category+'\n\nPROMPT:\n'+p.body+(p.notes?'\n\nNOTES:\n'+p.notes:'')+'\n\n'+'-'.repeat(48)}).join('\n\n');downloadPromptFile('ai-creator-toolkit-prompts.txt','text/plain;charset=utf-8',output)});

renderPrompts();

let editingAssetId=null,editingReleaseId=null;
function readStore(key){return readArray(key)}
function writeStore(key,items){return writeArray(key,items)}
function fillEpisodeSelect(id,includeScenes){const select=document.getElementById(id);const old=select.value;select.innerHTML='<option value="">No episode linked</option>'+readEpisodes().map(function(ep){return '<option value="'+escapeHtml(ep.id)+'">'+escapeHtml(ep.title)+'</option>'}).join('');if(readEpisodes().some(function(ep){return ep.id===old}))select.value=old;if(includeScenes)fillSceneSelect(select.value)}
function fillSceneSelect(episodeId){const select=document.getElementById('assetScene');const old=select.value;const scenes=readStore('aiCreatorToolkit.scenes.v2').filter(function(sc){return !episodeId||sc.episodeId===episodeId});select.innerHTML='<option value="">No scene linked</option>'+scenes.map(function(sc){return '<option value="'+escapeHtml(sc.id)+'">Scene '+escapeHtml(sc.number)+(sc.title?' · '+escapeHtml(sc.title):'')+'</option>'}).join('');if(scenes.some(function(sc){return sc.id===old}))select.value=old}
function resetAssetForm(){editingAssetId=null;document.getElementById('assetFormTitle').textContent='Add production asset';document.getElementById('saveAsset').textContent='Save asset';['assetName','assetUrl','assetNotes'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('assetType').value='Image';document.getElementById('assetStatus').value='Planned';document.getElementById('assetEpisode').value='';fillSceneSelect('')}
function openAssetForm(item){fillEpisodeSelect('assetEpisode',true);resetAssetForm();if(item){editingAssetId=item.id;document.getElementById('assetFormTitle').textContent='Edit asset';document.getElementById('saveAsset').textContent='Update asset';document.getElementById('assetName').value=item.name||'';document.getElementById('assetType').value=item.type||'Other';document.getElementById('assetEpisode').value=item.episodeId||'';fillSceneSelect(item.episodeId||'');document.getElementById('assetScene').value=item.sceneId||'';document.getElementById('assetStatus').value=item.status||'Planned';document.getElementById('assetUrl').value=item.url||'';document.getElementById('assetNotes').value=item.notes||''}document.getElementById('assetForm').classList.remove('hidden')}
document.getElementById('showAssetForm').addEventListener('click',function(){openAssetForm(null)});
document.getElementById('cancelAsset').addEventListener('click',function(){document.getElementById('assetForm').classList.add('hidden');resetAssetForm()});
document.getElementById('assetEpisode').addEventListener('change',function(){fillSceneSelect(this.value)});
document.getElementById('saveAsset').addEventListener('click',function(){const name=document.getElementById('assetName').value.trim();if(!name){document.getElementById('assetName').focus();return}const rawUrl=document.getElementById('assetUrl').value.trim();const safeUrl=safeHttpUrl(rawUrl);if(rawUrl&&!safeUrl){window.alert('Enter a valid web address beginning with http:// or https://.');document.getElementById('assetUrl').focus();return}const items=readStore(assetStoreKey);const record={id:editingAssetId||Date.now().toString(),name:name,type:document.getElementById('assetType').value,episodeId:document.getElementById('assetEpisode').value,sceneId:document.getElementById('assetScene').value,status:document.getElementById('assetStatus').value,url:safeUrl,notes:document.getElementById('assetNotes').value.trim(),updatedAt:new Date().toISOString()};const i=items.findIndex(function(x){return x.id===editingAssetId});if(i>=0)items[i]=record;else items.unshift(record);if(!writeStore(assetStoreKey,items))return;document.getElementById('assetForm').classList.add('hidden');resetAssetForm();renderAssets()});
document.getElementById('assetSearch').addEventListener('input',renderAssets);document.getElementById('assetFilter').addEventListener('change',renderAssets);
function renderAssets(){const all=readStore(assetStoreKey),q=document.getElementById('assetSearch').value.trim().toLowerCase(),type=document.getElementById('assetFilter').value;const items=all.filter(function(x){return(!q||[x.name,x.notes,x.url,x.status].join(' ').toLowerCase().includes(q))&&(!type||x.type===type)});document.getElementById('assetSummary').textContent=items.length+' of '+all.length+' assets';const list=document.getElementById('assetList');if(!items.length){list.innerHTML='<div class="module-placeholder" style="grid-column:1/-1"><h3>'+(all.length?'No matching assets':'No assets tracked yet')+'</h3><p>Add a record for a generated image, video, audio file or thumbnail.</p></div>';return}list.innerHTML=items.map(function(x){const ep=readEpisodes().find(function(e){return e.id===x.episodeId});const sc=readStore('aiCreatorToolkit.scenes.v2').find(function(a){return a.id===x.sceneId});return '<article class="record-card"><span class="prompt-category">'+escapeHtml(x.type)+'</span><h3>'+escapeHtml(x.name)+'</h3><div class="record-meta">'+escapeHtml(x.status)+' · '+escapeHtml(ep?ep.title:'No episode')+(sc?' · Scene '+escapeHtml(sc.number):'')+'</div>'+(safeHttpUrl(x.url)?'<p class="asset-link"><a href="'+escapeHtml(safeHttpUrl(x.url))+'" target="_blank" rel="noopener noreferrer">Open asset location ↗</a></p>':'<p>No file link added.</p>')+(x.notes?'<p>'+escapeHtml(x.notes)+'</p>':'')+'<div class="record-toolbar"><button class="secondary" data-edit-asset="'+escapeHtml(x.id)+'">Edit</button><button class="secondary" data-delete-asset="'+escapeHtml(x.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-asset]').forEach(function(b){b.addEventListener('click',function(){const x=readStore(assetStoreKey).find(function(a){return a.id===b.dataset.editAsset});if(x)openAssetForm(x)})});list.querySelectorAll('[data-delete-asset]').forEach(function(b){b.addEventListener('click',function(){if(!window.confirm('Delete this asset record?'))return;if(!writeStore(assetStoreKey,readStore(assetStoreKey).filter(function(x){return x.id!==b.dataset.deleteAsset})))return;renderAssets()})})}
function resetReleaseForm(){editingReleaseId=null;document.getElementById('releaseFormTitle').textContent='Plan a release';document.getElementById('saveRelease').textContent='Save release';['releaseTitle','releaseDate','releaseUrl','releaseNotes'].forEach(function(id){document.getElementById(id).value=''});document.getElementById('releaseEpisode').value='';document.getElementById('releasePlatform').value='YouTube';document.getElementById('releaseStatus').value='Draft'}
function openReleaseForm(item){fillEpisodeSelect('releaseEpisode',false);resetReleaseForm();if(item){editingReleaseId=item.id;document.getElementById('releaseFormTitle').textContent='Edit release';document.getElementById('saveRelease').textContent='Update release';document.getElementById('releaseTitle').value=item.title||'';document.getElementById('releaseEpisode').value=item.episodeId||'';document.getElementById('releasePlatform').value=item.platform||'Other';document.getElementById('releaseStatus').value=item.status||'Draft';document.getElementById('releaseDate').value=item.date||'';document.getElementById('releaseUrl').value=item.url||'';document.getElementById('releaseNotes').value=item.notes||''}document.getElementById('releaseForm').classList.remove('hidden')}
document.getElementById('showReleaseForm').addEventListener('click',function(){openReleaseForm(null)});document.getElementById('cancelRelease').addEventListener('click',function(){document.getElementById('releaseForm').classList.add('hidden');resetReleaseForm()});
document.getElementById('saveRelease').addEventListener('click',function(){const title=document.getElementById('releaseTitle').value.trim();if(!title){document.getElementById('releaseTitle').focus();return}const rawUrl=document.getElementById('releaseUrl').value.trim();const safeUrl=safeHttpUrl(rawUrl);if(rawUrl&&!safeUrl){window.alert('Enter a valid web address beginning with http:// or https://.');document.getElementById('releaseUrl').focus();return}const items=readStore(releaseStoreKey);const record={id:editingReleaseId||Date.now().toString(),title:title,episodeId:document.getElementById('releaseEpisode').value,platform:document.getElementById('releasePlatform').value,status:document.getElementById('releaseStatus').value,date:document.getElementById('releaseDate').value,url:safeUrl,notes:document.getElementById('releaseNotes').value.trim(),updatedAt:new Date().toISOString()};const i=items.findIndex(function(x){return x.id===editingReleaseId});if(i>=0)items[i]=record;else items.unshift(record);if(!writeStore(releaseStoreKey,items))return;document.getElementById('releaseForm').classList.add('hidden');resetReleaseForm();renderReleases()});
function renderReleases(){const items=readStore(releaseStoreKey),list=document.getElementById('releaseList');if(!items.length){list.innerHTML='<div class="module-placeholder"><h3>No releases planned yet</h3><p>Create a release record to prepare titles, platform, schedule and publication links.</p></div>';return}list.innerHTML=items.map(function(x){const ep=readEpisodes().find(function(e){return e.id===x.episodeId});return '<article class="record-card"><span class="prompt-category">'+escapeHtml(x.platform)+'</span><h3>'+escapeHtml(x.title)+'</h3><div class="record-meta">'+escapeHtml(x.status)+(x.date?' · '+escapeHtml(x.date):'')+' · '+escapeHtml(ep?ep.title:'No episode linked')+'</div>'+(safeHttpUrl(x.url)?'<p class="asset-link"><a href="'+escapeHtml(safeHttpUrl(x.url))+'" target="_blank" rel="noopener noreferrer">Open published content ↗</a></p>':'')+(x.notes?'<p>'+escapeHtml(x.notes)+'</p>':'')+'<div class="record-toolbar"><button class="secondary" data-edit-release="'+escapeHtml(x.id)+'">Edit</button><button class="secondary" data-delete-release="'+escapeHtml(x.id)+'">Delete</button></div></article>'}).join('');list.querySelectorAll('[data-edit-release]').forEach(function(b){b.addEventListener('click',function(){const x=readStore(releaseStoreKey).find(function(a){return a.id===b.dataset.editRelease});if(x)openReleaseForm(x)})});list.querySelectorAll('[data-delete-release]').forEach(function(b){b.addEventListener('click',function(){if(!window.confirm('Delete this release record?'))return;if(!writeStore(releaseStoreKey,readStore(releaseStoreKey).filter(function(x){return x.id!==b.dataset.deleteRelease})))return;renderReleases()})})}
function downloadWorkspaceJson(name,data){const blob=new Blob([data],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}
const workspaceStores={projects:storeKey,characters:characterStoreKey,episodes:episodeStoreKey,scenes:'aiCreatorToolkit.scenes.v2',prompts:'aiCreatorToolkit.prompts.v2',assets:assetStoreKey,releases:releaseStoreKey};
document.getElementById('exportWorkspace').addEventListener('click',function(){const data={app:'AI Creator Toolkit',version:2,exportedAt:new Date().toISOString(),data:{}};Object.keys(workspaceStores).forEach(function(k){data.data[k]=readStore(workspaceStores[k])});downloadWorkspaceJson('ai-creator-toolkit-backup.json',JSON.stringify(data,null,2));document.getElementById('backupMessage').textContent='Backup exported. Keep this JSON file somewhere safe.'});
document.getElementById('importWorkspaceButton').addEventListener('click',function(){document.getElementById('importWorkspaceFile').click()});
document.getElementById('importWorkspaceFile').addEventListener('change',function(){const file=this.files&&this.files[0];if(!file)return;const input=this;const message=document.getElementById('backupMessage');if(file.size>5*1024*1024){message.textContent='This backup is larger than the 5 MB import limit.';input.value='';return}const reader=new FileReader();reader.onload=function(){try{const parsed=JSON.parse(reader.result);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!parsed.data||typeof parsed.data!=='object'||Array.isArray(parsed.data))throw new Error('Invalid backup format.');const entries={};Object.keys(workspaceStores).forEach(function(k){if(Object.prototype.hasOwnProperty.call(parsed.data,k)){window.ToolkitStorage.validateRecordArray(parsed.data[k],k);entries[workspaceStores[k]]=parsed.data[k]}});if(!Object.keys(entries).length)throw new Error('No recognized toolkit records found.');if(!window.confirm('Import this backup? Existing data for included sections will be replaced. Export a backup first if you need to keep it.'))return;window.ToolkitStorage.replaceArrays(entries);syncAllWorkspaceCollections();renderProjects();renderDashboard();renderCharacters();renderEpisodes();renderStoryboard();renderPrompts();renderAssets();renderReleases();message.textContent='Backup imported and validated successfully.'}catch(e){message.textContent='Could not import this file: '+e.message}};reader.onerror=function(){message.textContent='Could not read this backup file.'};reader.readAsText(file);input.value=''});


/* AI Assistant: streaming replies and locally saved conversation history. */
const assistantHistoryKey='aiCreatorToolkit.assistantHistory.v1';
let assistantStatusCheck=0;
let assistantBusy=false;
let assistantHistory=[];
function readAssistantHistory(){
 try{
  const raw=window.localStorage&&window.localStorage.getItem(assistantHistoryKey);
  const parsed=raw?JSON.parse(raw):[];
  return Array.isArray(parsed)?parsed.filter(function(item){return item&&(item.role==='user'||item.role==='assistant')&&typeof item.content==='string'}).slice(-40):[];
 }catch(error){return []}
}
function saveAssistantHistory(){
 try{if(window.localStorage)window.localStorage.setItem(assistantHistoryKey,JSON.stringify(assistantHistory.slice(-40)))}catch(error){}
}
function renderAssistantStatus(){
 const status=document.getElementById('assistantConnectionStatus');if(!status)return;
 const checkId=++assistantStatusCheck;
 if(!window.ToolkitApi||!window.ToolkitApi.isConfigured||typeof window.ToolkitApi.checkHealth!=='function'){
  status.textContent='Not connected · secure backend required';status.classList.toggle('assistant-status-ready',false);return;
 }
 status.textContent='Checking AI service…';status.classList.toggle('assistant-status-ready',false);
 window.ToolkitApi.checkHealth().then(function(ready){
  if(checkId!==assistantStatusCheck)return;
  status.textContent=ready?'AI service online · ready to chat':'Backend unavailable · check Worker settings';
  status.classList.toggle('assistant-status-ready',ready);
 }).catch(function(){if(checkId!==assistantStatusCheck)return;status.textContent='Backend unavailable · check Worker settings';status.classList.toggle('assistant-status-ready',false)});
}
function scrollAssistantToBottom(){
 const area=document.getElementById('assistantMessages');if(area){if(typeof area.scrollTo==='function')area.scrollTo({top:area.scrollHeight,behavior:'smooth'});else area.scrollTop=area.scrollHeight;}
}
function appendAssistantMessage(role,message,options){
 const area=document.getElementById('assistantMessages'),article=document.createElement('article');
 article.className='assistant-message '+(role==='assistant'?'assistant-message-ai':role==='user'?'assistant-message-user':'assistant-message-system');
 const label=document.createElement('strong'),body=document.createElement('p');
 label.textContent=role==='assistant'?'AI Assistant':role==='user'?'You':'Toolkit';body.textContent=String(message||'');
 article.appendChild(label);article.appendChild(body);area.appendChild(article);scrollAssistantToBottom();
 if(options&&options.typing){article.classList.add('assistant-message-typing');body.textContent='Thinking';const dots=document.createElement('span');dots.className='assistant-typing-dots';dots.textContent='…';body.appendChild(dots)}
 return {article:article,body:body};
}
function restoreAssistantHistory(){
 assistantHistory=readAssistantHistory();
 assistantHistory.forEach(function(item){appendAssistantMessage(item.role,item.content)});
}
function rememberAssistantMessage(role,content){
 assistantHistory.push({role:role,content:String(content||'')});assistantHistory=assistantHistory.slice(-40);saveAssistantHistory();
}
function assistantClip(value,max){return String(value||'').slice(0,max)}
function buildAssistantContext(){
 return {
  projects:readProjects().slice(0,12).map(function(p){return {id:p.id,name:assistantClip(p.name,100),description:assistantClip(p.description,240)}}),
  characters:readCharacters().slice(0,12).map(function(c){return {name:assistantClip(c.name,100),role:assistantClip(c.role,100),appearance:assistantClip(c.appearance,350),personality:assistantClip(c.personality,350),projectId:c.projectId||''}}),
  episodes:readEpisodes().slice(0,15).map(function(e){return {title:assistantClip(e.title,120),number:e.number||'',status:assistantClip(e.status,50),hook:assistantClip(e.hook,350),story:assistantClip(e.story,500),ending:assistantClip(e.ending,350),projectId:e.projectId||'',characterId:e.characterId||''}}),
  scenes:readScenes().slice(0,25).map(function(s){return {number:s.number||'',title:assistantClip(s.title,120),shot:assistantClip(s.shot,60),visual:assistantClip(s.visual,350),action:assistantClip(s.action,350),camera:assistantClip(s.camera,300),dialogue:assistantClip(s.dialogue,250),prompt:assistantClip(s.prompt,700),episodeId:s.episodeId||''}}),
  prompts:readPrompts().slice(0,12).map(function(p){return {title:assistantClip(p.title,120),category:assistantClip(p.category,80),body:assistantClip(p.body,500),notes:assistantClip(p.notes,180)}})
 };
}
async function sendAssistantMessage(message){
 const text=String(message||'').trim();if(!text||assistantBusy)return;
 if(!window.ToolkitApi||!window.ToolkitApi.isConfigured){appendAssistantMessage('system','The AI backend is not connected yet. Please check the connection status and try again.');renderAssistantStatus();return}
 const context=document.getElementById('assistantIncludeContext').checked?buildAssistantContext():null;
 const send=document.getElementById('assistantSend'),input=document.getElementById('assistantInput');
 appendAssistantMessage('user',text);rememberAssistantMessage('user',text);
 const history=assistantHistory.slice(0,-1).slice(-10);
 const pending=appendAssistantMessage('assistant','',{typing:true});
 assistantBusy=true;send.disabled=true;send.textContent='Sending…';
 try{
  const reply=await window.ToolkitAssistant.sendMessage(text,context,history,function(token,full){
   pending.article.classList.remove('assistant-message-typing');pending.body.textContent=full;scrollAssistantToBottom();
  });
  pending.article.classList.remove('assistant-message-typing');pending.body.textContent=reply;
  rememberAssistantMessage('assistant',reply);
 }catch(error){
  pending.article.remove();
  const failed=appendAssistantMessage('system','I couldn’t get a reply: '+error.message);
  const retry=document.createElement('button');retry.type='button';retry.className='assistant-retry';retry.textContent='Retry';retry.addEventListener('click',function(){failed.article.remove();sendAssistantMessage(text)});failed.article.appendChild(retry);
 }finally{
  assistantBusy=false;send.disabled=false;send.textContent='Send message →';input.focus();
 }
}
document.getElementById('assistantForm').addEventListener('submit',function(event){
 event.preventDefault();const input=document.getElementById('assistantInput'),message=input.value.trim();if(!message||assistantBusy)return;input.value='';sendAssistantMessage(message);
});
document.getElementById('assistantInput').addEventListener('keydown',function(event){
 if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();document.getElementById('assistantForm').requestSubmit()}
});
document.querySelectorAll('[data-assistant-prompt]').forEach(function(button){button.addEventListener('click',function(){const input=document.getElementById('assistantInput');input.value=button.dataset.assistantPrompt;input.focus()})});
/* Public accounts and cloud workspace sync. */
function setWorkspaceStatus(message,warning){
 const status=document.getElementById('workspaceStatus');
 if(!status)return;
 status.textContent=message;
 status.classList.toggle('status-warning',Boolean(warning));
}
function localWorkspaceSnapshot(){
 const snapshot={};
 Object.keys(workspaceStorageMap).forEach(function(name){snapshot[name]=readArray(workspaceStorageMap[name])});
 return snapshot;
}
function clearLocalWorkspace(){
 Object.keys(workspaceStorageMap).forEach(function(name){window.localStorage.removeItem(workspaceStorageMap[name])});
 window.localStorage.removeItem(assistantHistoryKey);
 window.localStorage.removeItem(pendingSyncStorageKey);
}
function syncWorkspaceCollection(collection,records){
 if(!currentUser||!window.ToolkitApi)return Promise.resolve();
 window.localStorage.setItem(pendingSyncStorageKey,'1');
 const revision=++syncRevision;
 const task=syncQueue.then(function(){
  return window.ToolkitApi.request('/workspace/sync',{method:'POST',body:{collection:collection,records:records}});
 }).then(function(){
  if(revision===syncRevision)window.localStorage.removeItem(pendingSyncStorageKey);
  setWorkspaceStatus('● Cloud saved',false);
 });
 syncQueue=task.catch(function(error){
  setWorkspaceStatus('● Sync needs attention',true);
  console.error('Cloud workspace sync failed:',error);
 });
 return syncQueue;
}
function syncAllWorkspaceCollections(snapshot){
 const data=snapshot||localWorkspaceSnapshot();
 window.localStorage.setItem(pendingSyncStorageKey,'1');
 let chain=syncQueue;
 Object.keys(workspaceStorageMap).forEach(function(collection){
  chain=chain.then(function(){
   return window.ToolkitApi.request('/workspace/sync',{
    method:'POST',body:{collection:collection,records:Array.isArray(data[collection])?data[collection]:[]}
   });
  });
 });
 const revision=++syncRevision;
 const task=chain.then(function(){
  if(revision===syncRevision)window.localStorage.removeItem(pendingSyncStorageKey);
  setWorkspaceStatus('● Cloud saved',false);
 });
 syncQueue=task.catch(function(error){
  setWorkspaceStatus('● Sync needs attention',true);
  console.error('Cloud workspace sync failed:',error);
 });
 return syncQueue;
}
function hydrateLocalWorkspace(collections){
 Object.keys(workspaceStorageMap).forEach(function(collection){
  const records=collections&&Array.isArray(collections[collection])?collections[collection]:[];
  window.localStorage.setItem(workspaceStorageMap[collection],JSON.stringify(records));
 });
}
function renderFullWorkspace(){
 renderDashboard();renderProjects();renderCharacters();renderEpisodes();renderStoryboard();
 renderPrompts();renderAssets();renderReleases();restoreAssistantHistory();renderAssistantStatus();renderMediaLibrary();
}
function getAppRoot(){return typeof document.querySelector==='function'?document.querySelector('.app'):null;}
function formatMediaSize(bytes){
 const size=Number(bytes)||0;
 if(size<1024)return size+' B';
 if(size<1024*1024)return (size/1024).toFixed(1)+' KB';
 return (size/(1024*1024)).toFixed(1)+' MB';
}
async function renderMediaLibrary(){
 const list=document.getElementById('mediaLibrary');
 const status=document.getElementById('mediaStatus');
 if(!list||!currentUser||!window.ToolkitApi)return;
 list.innerHTML='<p class="notice">Loading your private media library…</p>';
 try{
  const result=await window.ToolkitApi.request('/media');
  const files=Array.isArray(result.files)?result.files:[];
  if(status)status.textContent=files.length+' files · 250 MB storage per account';
  if(!files.length){list.innerHTML='<div class="empty"><div class="empty-icon">▣</div><strong>Your media library is empty</strong><p>Upload a reference image, video, audio track or PDF to get started.</p></div>';return}
  list.innerHTML=files.map(function(file){
   return '<article class="media-item"><div class="media-item-info"><strong>'+escapeHtml(file.name)+'</strong><small>'+escapeHtml(file.type)+' · '+formatMediaSize(file.size)+'</small></div><div class="media-item-actions"><button class="secondary" type="button" data-download-media="'+escapeHtml(file.id)+'">Download</button><button class="secondary" type="button" data-delete-media="'+escapeHtml(file.id)+'">Delete</button></div></article>';
  }).join('');
  list.querySelectorAll('[data-download-media]').forEach(function(button){
   button.addEventListener('click',async function(){
    button.disabled=true;
    try{
     const file=files.find(function(item){return item.id===button.dataset.downloadMedia});
     const blob=await window.ToolkitApi.requestFile('/media/'+button.dataset.downloadMedia);
     const objectUrl=URL.createObjectURL(blob);
     const anchor=document.createElement('a');anchor.href=objectUrl;anchor.download=file?file.name:'download';
     document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(objectUrl);
    }catch(error){window.alert(error.message||'Could not download this file.')}
    finally{button.disabled=false}
   });
  });
  list.querySelectorAll('[data-delete-media]').forEach(function(button){
   button.addEventListener('click',async function(){
    const file=files.find(function(item){return item.id===button.dataset.deleteMedia});
    if(!window.confirm('Delete '+(file?file.name:'this file')+' from your cloud media library?'))return;
    button.disabled=true;
    try{await window.ToolkitApi.request('/media/'+button.dataset.deleteMedia,{method:'DELETE'});await renderMediaLibrary()}
    catch(error){window.alert(error.message||'Could not delete this file.');button.disabled=false}
   });
  });
 }catch(error){
  if(status)status.textContent=error.message||'Media library unavailable';
  list.innerHTML='<p class="notice">Cloud media storage is not enabled yet. You can still use the rest of your workspace.</p>';
 }
}
function initializeMediaUploads(){
 const form=document.getElementById('mediaUploadForm');
 if(!form)return;
 form.addEventListener('submit',async function(event){
  event.preventDefault();
  const input=document.getElementById('mediaFile');
  const status=document.getElementById('mediaUploadMessage');
  const button=document.getElementById('mediaUploadButton');
  const file=input.files&&input.files[0];
  if(!file){status.textContent='Choose a file first.';return}
  if(file.size>25*1024*1024){status.textContent='Each file must be 25 MB or smaller.';return}
  button.disabled=true;status.textContent='Uploading '+file.name+'…';
  try{
   await window.ToolkitApi.requestBinary('/media/upload',file);
   input.value='';status.textContent='Upload complete. Your file is stored privately in your account.';
   await renderMediaLibrary();
  }catch(error){status.textContent=error.message||'Upload failed. Please try again.'}
  finally{button.disabled=false}
 });
}
initializeMediaUploads();
let authMode='login';
function setAuthMode(mode){
 authMode=['login','register','owner-setup'].includes(mode)?mode:'login';
 const owner=authMode==='owner-setup';
 const register=authMode==='register';
 document.getElementById('authTitle').textContent=owner?'Set up platform Owner':register?'Create your account':'Welcome back';
 document.getElementById('authDescription').textContent=owner?'Create the private Owner account using the one-time setup key.':'Create a free account or sign in to your private creator workspace.';
 document.getElementById('authSubmit').textContent=owner?'Create Owner account':register?'Create account':'Sign in';
 document.getElementById('authToggle').textContent=register?'Already have an account? Sign in':'New here? Create an account';
 document.getElementById('ownerSetupKeyField').classList.toggle('hidden',!owner);
 document.getElementById('ownerSetupToggle').classList.toggle('hidden',owner);
 document.getElementById('authPassword').autocomplete=owner||register?'new-password':'current-password';
 document.getElementById('authMessage').textContent='';
}
async function finishAuthentication(user){
 const previousUser=window.localStorage.getItem(lastUserStorageKey);
 if(previousUser&&previousUser!=='signed-out'&&previousUser!==user.id)clearLocalWorkspace();
 const localSnapshot=localWorkspaceSnapshot();
 const pending=window.localStorage.getItem(pendingSyncStorageKey)==='1';
 const response=await window.ToolkitApi.request('/workspace');
 const remote=response&&response.collections?response.collections:{};
 const remoteHasData=Object.keys(remote).some(function(key){return Array.isArray(remote[key])&&remote[key].length>0});
 if(pending||!remoteHasData){
  currentUser=user;
  await syncAllWorkspaceCollections(localSnapshot);
 }else{
  hydrateLocalWorkspace(remote);
 }
 window.localStorage.setItem(lastUserStorageKey,user.id);
 showAuthenticatedWorkspace(user);
}
function showAuthenticatedWorkspace(user){
 currentUser=user;
 document.getElementById('authGate').hidden=true;
 document.querySelector('.app').classList.remove('auth-locked');
 const email=user.email||'Creator';
 document.getElementById('accountLabel').textContent=(user.role==='owner'?'OWNER · ':'')+email;
 document.getElementById('accountAvatar').textContent=email.charAt(0).toUpperCase();
 setWorkspaceStatus('● Cloud workspace',false);
 renderFullWorkspace();
}
async function initializeAuthentication(){
 const gate=document.getElementById('authGate');
 document.getElementById('authToggle').addEventListener('click',function(){setAuthMode(authMode==='register'?'login':'register')});
 document.getElementById('ownerSetupToggle').addEventListener('click',function(){setAuthMode('owner-setup')});
 document.getElementById('authForm').addEventListener('submit',async function(event){
  event.preventDefault();
  const email=document.getElementById('authEmail').value.trim();
  const password=document.getElementById('authPassword').value;
  const message=document.getElementById('authMessage');
  const submit=document.getElementById('authSubmit');
  submit.disabled=true;message.textContent=authMode==='register'?'Creating your account…':'Signing in…';
  try{
   const endpoint=authMode==='owner-setup'?'/auth/owner-setup':authMode==='register'?'/auth/register':'/auth/login';
   const body={email:email,password:password};
   if(authMode==='owner-setup')body.setupKey=document.getElementById('ownerSetupKey').value;
   const result=await window.ToolkitApi.request(endpoint,{method:'POST',body:body});
   await finishAuthentication(result.user);
  }catch(error){message.textContent=error.message||'Could not sign in. Please try again.'}
  finally{submit.disabled=false}
 });
 document.getElementById('signOutButton').addEventListener('click',async function(){
  if(!window.confirm('Sign out of your creator workspace?'))return;
  await syncQueue;
  if(window.localStorage.getItem(pendingSyncStorageKey)==='1'){
   window.alert('Your latest changes have not synced yet. Please check your connection before signing out.');
   return;
  }
  try{await window.ToolkitApi.request('/auth/logout',{method:'POST',body:{}})}catch(error){
   window.alert('Could not securely sign out. Please try again.');return;
  }
  currentUser=null;clearLocalWorkspace();window.localStorage.setItem(lastUserStorageKey,'signed-out');
  document.querySelector('.app').classList.add('auth-locked');gate.hidden=false;
  document.getElementById('authForm').reset();setAuthMode('login');
 });
 gate.hidden=true;
 try{
  const result=await window.ToolkitApi.request('/auth/me');
  await finishAuthentication(result.user);
 }catch(error){
  currentUser=null;gate.hidden=false;document.querySelector('.app').classList.add('auth-locked');
  setWorkspaceStatus('● Sign in required',false);
 }
}

initializeAuthentication();
