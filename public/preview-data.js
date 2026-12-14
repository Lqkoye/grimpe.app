/* Aperçu local explicite : données fictives et stockage séparé de grimpe.v1. */
(() => {
  if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname) || new URLSearchParams(location.search).get('demo') !== '1') return;
  const now = Date.now();
  const profiles = [
    {id:'demo-camille',name:'Camille',emoji:'🦊',color:'#D3E8E3',max:3,goal:2600,autoGoal:false},
    {id:'demo-alex',name:'Alex',emoji:'🐻',color:'#E5DDF6',max:2,goal:1800,autoGoal:false}
  ];
  const colors = [0,0,1,2,0,3,1,0,2,3,0,2,0,0];
  const points = [20,60,200,500,800,1200,1600];
  function participation(profile, date, levels, flashIndexes){
    return {pid:profile.id,name:profile.name,emoji:profile.emoji,color:profile.color,max:profile.max,goal:profile.goal,
      events:levels.map((lv,i)=>({k:'bloc',lv,p:points[lv]*(flashIndexes.includes(i)?1.5:1),...(flashIndexes.includes(i)?{fl:true}:{}),t:date+(i+1)*180000}))};
  }
  const dates = [5,3,1].map(days=>now-days*86400000);
  const sessions=dates.map((date,i)=>({id:'demo-session-'+i,title:['Les premiers appuis','La séance du soir','Un peu plus haut'][i],date,end:date+72*60000,done:true,
    parts:[participation(profiles[0],date,[...colors,...[2,3,1,2,0,3,0,0].slice(0,i*3+2)],i===2?[0,2,3,5]:[0,2,3])]}));
  const activeDate=now-46*60000;
  sessions.push({id:'demo-active',title:'La séance du jour',date:activeDate,done:false,parts:[participation(profiles[0],activeDate,colors,[0,2,3])]});
  window.NOBO_DEMO={profiles,sessions,exercises:[],projects:[],activeId:'demo-active',muted:true,onboarded:true,lastBackup:now};
})();
