// 格式化時間顯示（今天 / 昨天 / 月/日）
function formatTimeSmart(ts){
  const d=new Date(ts);
  const now=new Date();
  const sameDay=d.getFullYear()===now.getFullYear() &&
    d.getMonth()===now.getMonth() && d.getDate()===now.getDate();
  const yesterday=new Date(); yesterday.setDate(now.getDate()-1);
  const isYesterday=d.getFullYear()===yesterday.getFullYear() &&
    d.getMonth()===yesterday.getMonth() && d.getDate()===yesterday.getDate();
  const time=`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  if(sameDay) return time;
  if(isYesterday) return `昨天 ${time}`;
  return `${d.getMonth()+1}/${d.getDate()} ${time}`;
}

// 簡單搜尋聊天室或訊息
function filterElements(containerSelector, keyword){
  const kw=keyword.toLowerCase();
  document.querySelectorAll(containerSelector).forEach(el=>{
    el.style.display=el.innerText.toLowerCase().includes(kw)?"block":"none";
  });
}