import React, { createRef, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Field, Card, Empty, DayPicker, Button } from '../components/ui';
import { styles, palette } from '../theme';
import { RichTextEditor } from '../components/RichTextEditor';
import { escapeHtml } from '../components/richHtml';
import { editableBlocks, journalSnapshot } from '../../features';
import { makeId } from '../../workspace';
import { EditorModal } from '../components/mobile';
import { focusReport } from '../../domain/focus-report';
import { useScreenBack } from '../navigation/ScreenBack';
import { GrowingTextInput } from '../components/GrowingTextInput';
import { JournalCalendar } from '../components/JournalCalendar';
import { useScreenFooter } from '../components/ScreenFooter';
import { useJournalDraft } from '../components/useJournalDraft';
import { Picker } from '@react-native-picker/picker';

const toolGrid = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 };
function ToolButton({ style, ...props }) {
  return <Button secondary {...props} style={[{ minHeight: 48, paddingVertical: 8, borderRadius: 8 }, style]} textStyle={{ fontSize: 12, textTransform: 'none', fontWeight: '500' }}/>;
}

export function JournalScreen({ data: savedData, today, update: persist, workspace }) {
  const [selected, setSelected] = useState(null);
  const [opened, setOpened] = useState(false), [blockActions, setBlockActions] = useState(null);
  const [toolsPage,setToolsPage]=useState('main');
  const openTools=page=>{setToolsPage(page);setToolsOpen(true);};
  const [query, setQuery] = useState(''), [toolsOpen,setToolsOpen]=useState(false);
  useScreenBack(() => { if (blockActions) { setBlockActions(null); return true; } if (toolsOpen) { if(toolsPage!=='main')setToolsPage('main');else setToolsOpen(false);return true; } if(dateOpen){setDateOpen(false);return true;} if(active){editors.current.get(active)?.current?.blur();Keyboard.dismiss();if(Platform.OS==='web')document.activeElement?.blur();setActive(null);return true;} if (opened) { setOpened(false); return true; } return false; });
  const [active,setActive]=useState(null), [expanded,setExpanded]=useState({}), [dateOpen,setDateOpen]=useState(false);
  const editors=useRef(new Map()), emptyIds=useRef(new Map());
  const editorRef=key=>{if(!editors.current.has(key))editors.current.set(key,createRef());return editors.current.get(key);};
  const day = selected ?? today;
  const {data, update, save, dirty, saving, status:saveState} = useJournalDraft(savedData,day,persist);
  const saveButton = <Button label={saving?'Saving...':'Save journal'} disabled={!dirty||saving} onPress={save}/>;
  if(!emptyIds.current.has(day))emptyIds.current.set(day,makeId());
  const savedBlocks=data.journalBlocks?.[day]||[];
  const blocks=savedBlocks.length?savedBlocks:[{id:emptyIds.current.get(day),type:'text',text:data.journal[day]||''}];
  const changeBlock = (id, change) => update(s => { if(!s.journalBlocks?.[day]?.length)editableBlocks(s,day)[0].id=blocks[0].id; const block = editableBlocks(s, day).find(b => b.id === id); if (block) change(block); s.journal[day] = s.journalBlocks[day].map(b => b.text || '').join('\n'); });
  const move = (id, delta) => update(s => { const list = editableBlocks(s, day), i = list.findIndex(b => b.id === id); if (i + delta < 0 || i + delta >= list.length) return false; [list[i], list[i + delta]] = [list[i + delta], list[i]]; });
  const insert = type => {update(s => { const list = editableBlocks(s, day); list.push(type === 'snapshot' ? journalSnapshot(s, day) : { id: makeId(), type, text: '' }); });setToolsOpen(false);};
  const actionBlock=blocks.find(b=>b.id===blockActions);
  const goToDate=value=>{setSelected(value);setActive(null);};
  useScreenFooter({kind:opened?'journal':null,layoutKey:day+':'+active,message:saveState+':' +(workspace?.error||''),
    header:()=> <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:6,borderBottomWidth:1,borderColor:palette.border,backgroundColor:palette.white}}>
      <Button secondary label="‹" accessibilityLabel="Back to journal calendar" style={{minWidth:44,borderWidth:0}} onPress={()=>setOpened(false)}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose journal date" onPress={()=>setDateOpen(true)} style={{flex:1,minHeight:48,justifyContent:'center',gap:3}}><Text style={[styles.label,{fontSize:13}]}>{new Date(day+'T12:00:00').toLocaleDateString([],{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</Text><Text accessibilityLiveRegion="polite" style={[styles.muted,{fontSize:10,color:workspace?.error?palette.error:palette.muted}]}>{workspace?.error?'Save needs attention':saveState}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Entry tools" onPress={()=>openTools('main')} style={{minWidth:44,minHeight:48,alignItems:'center',justifyContent:'center'}}><Text style={[styles.muted,{fontSize:22}]}>⋯</Text></Pressable>
    </View>,
    content:()=> !editors.current.get(active)?.current ? <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingVertical:4,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.white}}><Text style={styles.muted}>{blocks.filter(b=>b.type!=='snapshot').map(b=>b.text||'').join(' ').trim().split(/\s+/).filter(Boolean).length} words</Text><Button secondary label="＋ Block" accessibilityLabel="Add journal block" onPress={()=>openTools('add')}/>{saveButton}</View> : <View style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:6,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.white}}>
      <Button secondary label="Aa" accessibilityLabel="Text style and block options" onPress={()=>{if(blocks.some(b=>b.id===active))setBlockActions(active);else openTools('main');}} style={{minWidth:44}}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Formatting options" style={{flex:1}} contentContainerStyle={{gap:6}}>{[['bold','B'],['italic','I'],['underline','U'],['strikeThrough','S'],['insertUnorderedList','• List'],['insertOrderedList','1. List']].map(([command,label])=><Pressable key={command} accessibilityRole="button" accessibilityLabel={command} disabled={!editors.current.get(active)?.current} onMouseDown={e=>e.preventDefault()} onPress={()=>editors.current.get(active)?.current?.format(command)} style={[styles.button,styles.secondary,{minWidth:44,paddingHorizontal:8,opacity:editors.current.get(active)?.current?1:.45}]}><Text style={[styles.buttonText,styles.secondaryText]}>{label}</Text></Pressable>)}</ScrollView>
      {saveButton}
    </View>
  });
  if (!opened) return <JournalCalendar data={data} today={today} selected={day} onSelect={setSelected} onOpen={() => setOpened(true)} />;
  return <>
    <View style={{gap:10,minHeight:420}}>
      <GrowingTextInput key={day+'-title'} accessibilityLabel="Page title" placeholder="Untitled" placeholderTextColor={palette.muted} multiline value={data.journalTitles?.[day]??''} maxLength={200} onFocus={()=>setActive('title')} onChangeText={value=>update(state=>{(state.journalTitles??={})[day]=value;})} style={[styles.title,{fontSize:24,borderWidth:0,padding:0,color:palette.ink,textAlignVertical:'top'}]}/>
      {blocks.length ? <>
        {blocks.map((block, index) => <View key={block.id} style={{ gap: 2, paddingTop: block.type==='heading'?4:0, paddingLeft:block.type==='quote'?12:0, borderLeftWidth:block.type==='quote'?2:0, borderColor:palette.accent, backgroundColor:block.type==='callout'?palette.pale:'transparent', borderRadius:block.type==='callout'?6:0 }}>
          {block.type === 'snapshot' ? <View style={{gap:10}}><Button secondary label={expanded[block.id]?'Day snapshot ⌃':'Day snapshot ⌄'} accessibilityLabel="Toggle day snapshot" onPress={()=>setExpanded({...expanded,[block.id]:!expanded[block.id]})}/>{expanded[block.id]&&<View style={styles.card}><Text style={styles.label}>Day snapshot · {block.snapshot?.date || day}</Text><Text style={styles.muted}>{block.text}</Text>
            {!!block.snapshot && <Text style={styles.muted}>{block.snapshot.focus} focus · {block.snapshot.completed} completed · {block.snapshot.habits} habits</Text>}
            {(block.snapshot?.taskList || []).map((task, i) => <Text key={'task:' + i} style={styles.muted}>{task.done ? '✓' : '○'} {task.name}</Text>)}
            {(block.snapshot?.projects || []).map((p, i) => { let time = p.time; if (/NaN/.test(time || '')) { const report = focusReport(data.sessions, data.quests, block.snapshot.date, block.snapshot.date); const value = report?.tasks.filter(t => (data.projects.find(project => project.id === t.project)?.name || 'Unassigned') === p.name).reduce((n, t) => n + t.duration, 0); time = value ? Math.floor(value / 60000) + ' min (history)' : 'Time unavailable'; } return <Text key={i} style={styles.muted}>{p.name} · {time}</Text>; })}
          </View>}</View> : block.type === 'divider' ? <View style={{ height: 1, backgroundColor: styles.card.borderColor, marginVertical: 10 }} /> : <>
            <View style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}>
              {block.type==='check' && <Pressable accessibilityRole="checkbox" accessibilityLabel="Mark journal to-do complete" accessibilityState={{checked:!!block.checked}} aria-checked={!!block.checked} onPress={()=>changeBlock(block.id,b=>{b.checked=!b.checked;})} style={{width:32,minHeight:40,alignItems:'center',justifyContent:'center'}}><View style={{height:20,width:20,borderWidth:1,borderColor:palette.accent,borderRadius:4,alignItems:'center',justifyContent:'center',backgroundColor:block.checked?palette.accent:'transparent'}}><Text style={{color:palette.accentInk,fontSize:13}}>{block.checked?'✓':''}</Text></View></Pressable>}
              {block.type==='bullet' && <Text style={[styles.itemTitle,{paddingTop:6}]}>•</Text>}
              <View style={{flex:1,minWidth:0,opacity:block.type==='check' && block.checked ? .65 : 1}}><RichTextEditor ref={editorRef(block.id)} externalToolbar onFocus={()=>setActive(block.id)} type={block.type} key={day+':'+block.id+':'+block.type} label={`Journal ${block.type}`} html={block.html||escapeHtml(block.text)} onChange={(html,text)=>changeBlock(block.id,b=>{b.html=html;b.text=text;})}/></View>
            </View>
          </>}
        </View>)}
      </> : <RichTextEditor key={day} label="Journal entry" html={escapeHtml(data.journal[day]||'')} onChange={(html,text)=>update(state=>{const block=editableBlocks(state,day)[0];block.html=html;block.text=text;state.journal[day]=text;})}/>}
    </View>
    <EditorModal sheet title="Journal date" visible={dateOpen} onClose={()=>setDateOpen(false)}><DayPicker day={day} today={today} onChange={goToDate}/><Button secondary label="Today" onPress={()=>{goToDate(today);setDateOpen(false);}}/></EditorModal>
    <EditorModal sheet maxWidth={480} title="Block options" visible={!!actionBlock} onClose={()=>setBlockActions(null)}>{actionBlock&&<>
      {!['snapshot','divider'].includes(actionBlock.type)&&<><Text style={styles.label}>Text style</Text><Picker accessibilityLabel="Journal block style" selectedValue={actionBlock.type} onValueChange={type=>changeBlock(actionBlock.id,b=>{b.type=type;})} style={{color:palette.ink,backgroundColor:palette.well,minHeight:52}}>{['text','heading','subheading','bullet','check','quote','callout'].map(type=><Picker.Item key={type} label={type[0].toUpperCase()+type.slice(1)} value={type}/>)}</Picker></>}
      <View style={toolGrid}><ToolButton label="Move up" style={{width:'48%'}} disabled={blocks.indexOf(actionBlock)===0} onPress={()=>move(actionBlock.id,-1)}/><ToolButton label="Move down" style={{width:'48%'}} disabled={blocks.indexOf(actionBlock)===blocks.length-1} onPress={()=>move(actionBlock.id,1)}/></View>
      <ToolButton label="Remove block" onPress={()=>{update(s=>{s.journalBlocks??={};s.journalBlocks[day]=(s.journalBlocks[day]||[]).filter(b=>b.id!==actionBlock.id);s.journal[day]=s.journalBlocks[day].map(b=>b.text||'').join('\n');});setBlockActions(null);setActive(null);}}/>
    </>}</EditorModal>
    <EditorModal sheet maxWidth={480} title={({'main':'Entry tools','add':'Add a block','blocks':'Manage blocks','templates':'Templates','search':'Find an entry'})[toolsPage]} visible={toolsOpen} onClose={()=>setToolsOpen(false)}>
    {toolsPage!=='main'&&<ToolButton label="‹ Entry tools" accessibilityLabel="Back to entry tools" style={{alignSelf:'flex-start',borderWidth:0,paddingHorizontal:0}} onPress={()=>setToolsPage('main')}/>}
    {toolsPage==='main'&&<View style={toolGrid}>{[['add','Add a block'],['blocks','Manage blocks'],['templates','Templates'],['search','Find an entry']].map(([page,label])=><ToolButton key={page} label={label} style={{width:'48%'}} onPress={()=>setToolsPage(page)}/>)}</View>}
    {toolsPage==='add'&&<View style={toolGrid}>{[['text','Text'],['heading','Heading'],['subheading','Subheading'],['bullet','Bullet list'],['check','To-do'],['quote','Quote'],['callout','Callout'],['divider','Divider'],['snapshot','Day snapshot']].map(([type,label])=><ToolButton key={type} label={label} accessibilityLabel={'Add '+type} style={{width:'48%'}} onPress={()=>insert(type)}/>)}</View>}
    {toolsPage==='blocks'&&<View style={{gap:8}}>{blocks.map((b,i)=><ToolButton key={b.id} label={`${i+1}. ${b.type} · ${(b.text||'Empty block').slice(0,45)}`} style={{alignItems:'flex-start'}} accessibilityLabel={`Actions for ${b.type} block ${i+1}`} onPress={()=>{setToolsOpen(false);setBlockActions(b.id);}}/>)}</View>}
    {toolsPage==='templates'&&<Card title="Templates"><View style={{gap:10}}>
      <ToolButton label="Daily reflection" onPress={() => update(s => { const list = editableBlocks(s, day); for (const text of ['What went well?', 'What did I learn?', 'What will I do tomorrow?']) list.push({ id: makeId(), type: 'heading', text }, { id: makeId(), type: 'text', text: '' }); })} />
      <ToolButton label="Save as my template" onPress={() => update(s => { s.settings.reflectionTemplate = { title: s.journalTitles?.[day] || 'My reflection', blocks: JSON.parse(JSON.stringify(editableBlocks(s, day))) }; })} />
      {!!data.settings.reflectionTemplate?.blocks && <ToolButton label="Insert my template" onPress={() => update(s => { editableBlocks(s, day).push(...s.settings.reflectionTemplate.blocks.map(b => b.type === 'snapshot' ? journalSnapshot(s, day) : { ...b, id: makeId() })); })} />}
    </View></Card>}
    {toolsPage==='search'&&<Card title="Find an entry"><Field label="Search journal" value={query} onChangeText={setQuery} />
      {!!query.trim() && [...new Set([...Object.keys(data.journal), ...Object.keys(data.journalBlocks || {})])].filter(date => `${data.journalTitles?.[date] || ''} ${data.journal[date] || ''} ${(data.journalBlocks?.[date] || []).map(b => b.text).join(' ')}`.toLowerCase().includes(query.toLowerCase())).sort().reverse().slice(0, 30).map(date => <Button key={date} secondary label={`${date} · ${data.journalTitles?.[date] || 'Journal'}`} onPress={() => { setSelected(date);setActive(null);setToolsOpen(false);setQuery(''); }} />)}
    </Card>}</EditorModal>
  </>;
}
