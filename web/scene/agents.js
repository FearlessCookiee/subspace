// ЕДИНСТВЕННОЕ место, где описаны агенты. Все виды (комнаты, светлая, список) читают этот список.
// st: rab = работает, zhd = ждёт хозяйку, tih = тихо, lom = сломалось.
// boss: true — главный, он принимает отчёты и обходит комнаты.
// Живые данные: задайте window.AGENTS_URL = 'https://…/agents.json' (тот же формат, массив) — страница будет перечитывать его раз в минуту.
window.AGENTS = [
  {id:'samost', boss:true, color:'#8a5a2b',
   name:{ru:'Самость',en:'Self',ar:'الذات'}, role:{ru:'главный, принимает отчёты',en:'the lead, receives reports',ar:'القائد، يستقبل التقارير'},
   st:'rab', now:{ru:'Слушает отчёты',en:'Listening to reports',ar:'يستمع إلى التقارير'},
   today:{ru:'Принял 4 отчёта, 1 письмо ушло в бездну',en:'Took 4 reports, 1 letter went into the abyss',ar:'استلم ٤ تقارير، ورسالة واحدة ذهبت إلى الهاوية'}, url:''},
  {id:'ten', color:'#3b3a55',
   name:{ru:'Тень',en:'Shadow',ar:'الظل'}, role:{ru:'Shaheen, ищет, что сломалось',en:'Shaheen, looks for what is broken',ar:'شاهين، يبحث عمّا تعطّل'},
   st:'rab', now:{ru:'Обходит сайты',en:'Patrolling the sites',ar:'يتفقد المواقع'},
   today:{ru:'Проверено 5 сайтов, поломок нет',en:'5 sites checked, nothing broken',ar:'فُحصت ٥ مواقع، لا أعطال'}, url:'https://shaheen.rassvet-ai.com'},
  {id:'giperkontrol', color:'#4f7fb8',
   name:{ru:'Гиперконтроль',en:'Hypercontrol',ar:'فرط التحكم'}, role:{ru:'маркетолог',en:'marketer',ar:'المسوّق'},
   st:'rab', now:{ru:'Отправляет страницы на индексацию',en:'Sending pages for indexing',ar:'يرسل الصفحات للفهرسة'},
   today:{ru:'Письма и индексация',en:'Emails and indexing',ar:'رسائل وفهرسة'}, url:'https://rassvet-ai.com'},
  {id:'sublimaciya', color:'#b8553f',
   name:{ru:'Сублимация',en:'Sublimation',ar:'التسامي'}, role:{ru:'писатель, творец',en:'writer, creator',ar:'الكاتب المبدع'},
   st:'zhd', now:{ru:'Ждёт тему недели',en:'Waiting for the topic of the week',ar:'ينتظر موضوع الأسبوع'},
   today:{ru:'Черновик статьи',en:'A draft article',ar:'مسودة مقال'}, url:'https://imago.rassvet-ai.com'},
  {id:'persona', color:'#2f8f8a',
   name:{ru:'Персона',en:'Persona',ar:'القناع'}, role:{ru:'Social Assistant',en:'Social Assistant',ar:'مساعدة التواصل'},
   st:'zhd', now:{ru:'Ждёт твоего «одобрить»',en:'Waiting for your approval',ar:'تنتظر موافقتك'},
   today:{ru:'Подготовлен пост',en:'A post is ready',ar:'منشور جاهز'}, url:'https://yuliyapsiholog.com'},
  {id:'ego', color:'#c9682e',
   name:{ru:'Эго',en:'Ego',ar:'الأنا'}, role:{ru:'Кухня: почта, работа, отклики',en:'The Kitchen: mail, jobs, replies',ar:'المطبخ: البريد والعمل والردود'},
   st:'rab', now:{ru:'Разбирает входящие',en:'Sorting the inbox',ar:'تفرز البريد الوارد'},
   today:{ru:'Прочитана вся почта',en:'All mail read',ar:'قُرئ كل البريد'}, url:'https://cookie.rassvet-ai.com'},
  {id:'trevoga', color:'#a08a5a',
   name:{ru:'Тревога',en:'Anxiety',ar:'القلق'}, role:{ru:'разведчик Тени',en:"the Shadow's scout",ar:'كشّاف الظل'},
   st:'tih', now:{ru:'Смотрит в телескоп',en:'Looking through the telescope',ar:'ينظر في التلسكوب'},
   today:{ru:'Новых угроз не видно',en:'No new threats in sight',ar:'لا تهديدات جديدة'}, url:''},
  // TODO: у Анимы сейчас ссылка на ВИТРИНУ Polyabyss (GitHub Pages). Когда подключится сайт Polyabyss — заменить url на сайт.
  {id:'anima', color:'#d98f6a',
   name:{ru:'Анима',en:'Anima',ar:'الأنيما'}, role:{ru:'разведчик Polyabyss',en:'the Polyabyss scout',ar:'كشّافة Polyabyss'},
   st:'tih', now:{ru:'Читает карту звёзд',en:'Reading the star map',ar:'تقرأ خريطة النجوم'},
   today:{ru:'0 находок',en:'0 findings',ar:'لا اكتشافات'}, url:'https://fearlesscookielab.github.io/polyabyss/'}
];
