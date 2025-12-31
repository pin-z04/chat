const usersRef=db.ref("users");

// 註冊
document.getElementById("registerBtn")?.addEventListener("click",()=>{
  const email=document.getElementById("email").value.trim();
  const password=document.getElementById("password").value.trim();
  const nickname=document.getElementById("nickname").value.trim();
  if(!email||!password||!nickname) return alert("請填寫所有欄位");

  usersRef.orderByChild("email").equalTo(email).once("value",snap=>{
    if(snap.exists()) return alert("帳號已存在");
    const userId=Date.now().toString();
    usersRef.child(userId).set({email,password,nickname,lastPasswordChange:0});
    alert("註冊成功，請登入");
    location.href="index.html";
  });
});

// 登入
document.getElementById("loginBtn")?.addEventListener("click",()=>{
  const email=document.getElementById("email").value.trim();
  const password=document.getElementById("password").value.trim();
  const errorMsg=document.getElementById("errorMsg"); if(!errorMsg) return;
  errorMsg.innerText="";

  if(!email||!password){ errorMsg.innerText="請輸入帳號與密碼"; return; }

  usersRef.orderByChild("email").equalTo(email).once("value",snap=>{
    if(!snap.exists()){ errorMsg.innerText="找不到此帳號"; return; }
    let user=null; snap.forEach(s=>user={id:s.key,...s.val()});
    if(user.password!==password){ errorMsg.innerText="密碼錯誤"; return; }

    localStorage.setItem("uid",user.id);
    localStorage.setItem("nickname",user.nickname);
    location.href="lobby.html";
  });
});
