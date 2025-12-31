window.addEventListener("DOMContentLoaded", () => {
  const messagesDiv = document.getElementById("messages");
  const messageInput = document.getElementById("messageInput");
  const sendBtn = document.getElementById("sendBtn");
  const chatTitle = document.getElementById("chatTitle");
  const membersDiv = document.getElementById("members");
  const searchInput = document.getElementById("searchMessage");

  const myId = localStorage.getItem("uid");
  const myNickname = localStorage.getItem("nickname") || "訪客";
  const chatId = localStorage.getItem("chatId");
  const chatName = localStorage.getItem("chatName") || "聊天室";

  const chatRef = db.ref("chats/" + chatId);
  const messagesRef = chatRef.child("messages");
  const membersRef = chatRef.child("members");

  // ----------------- 系統訊息（只在前端顯示） -----------------
  function systemMessage(text) {
    const div = document.createElement("div");
    div.className = "msg system";
    div.innerText = text;
    messagesDiv.appendChild(div);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }

  // ----------------- 顯示聊天室名稱與成員 -----------------
  function renderChatTitle(chatData, members) {
    const count = Object.keys(members || {}).length;
    chatTitle.innerText = `${chatData.name} (${count})`;
  }

  function renderMembers(members) {
    let html = "";
    for (let uid in members) {
      html += `${members[uid]} `;
      if (uid !== myId) html += `<button onclick="kickUser('${uid}')">踢</button>`;
      html += "<br>";
    }
    membersDiv.innerHTML = html;
  }

  // ----------------- 監聽聊天室成員變化 -----------------
  let previousMembers = {};
  membersRef.on("value", snap => {
    const members = snap.val() || {};
    renderMembers(members);

    // 成員加入聊天室
    for (let uid in members) {
      if (!previousMembers[uid]) {
        systemMessage(`${members[uid]} 已加入聊天室`);
      }
    }

    // 成員離開聊天室
    for (let uid in previousMembers) {
      if (!members[uid]) {
        systemMessage(`${previousMembers[uid]} 已離開聊天室`);
      }
    }

    previousMembers = members;
  });

  // ----------------- 監聽聊天室名稱變化 -----------------
  let lastKnownName = chatName;
  chatRef.on("value", snap => {
    const chatData = snap.val();
    if (!chatData) return;

    renderChatTitle(chatData, chatData.members);

    // 系統訊息：非自己修改才顯示
    if (chatData.name !== lastKnownName) {
      if (chatData.lastEditorName) {
        systemMessage(`${chatData.lastEditorName} 修改聊天室名稱為 ${chatData.name}`);
      }
      lastKnownName = chatData.name;
    }
  });

  // ----------------- 修改聊天室名稱 -----------------
  window.editChatName = () => {
    const newName = prompt("輸入新的聊天室名稱");
    if (!newName) return;
    chatRef.update({
      name: newName,
      lastEditorId: myId,
      lastEditorName: myNickname
    });
  };

  // ----------------- 發送訊息 -----------------
  function sendMessage() {
    const text = messageInput.value.trim();
    if (!text) return;

    const isImage = text.startsWith("http") && (text.endsWith(".jpg") || text.endsWith(".png") || text.endsWith(".gif"));
    const msgId = messagesRef.push().key;

    messagesRef.child(msgId).set({
      senderId: myId,
      name: myNickname,
      text,
      isImage,
      time: Date.now(),
      status: "sent"
    });

    messageInput.value = "";
  }

  sendBtn.addEventListener("click", sendMessage);
  messageInput.addEventListener("keypress", e => { if (e.key === "Enter") sendMessage(); });

  // ----------------- 訊息顯示 -----------------
  function formatTimeSmart(ts) {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    if (date.getTime() === today.setHours(0, 0, 0, 0)) return `今天 ${timeStr}`;
    if (date.getTime() === yesterday.getTime()) return `昨天 ${timeStr}`;
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${timeStr}`;
  }

  messagesRef.on("child_added", snap => {
    const data = snap.val(); 
    const key = snap.key;
    const div = document.createElement("div");
    div.className = "msg";
    div.id = key;
    if (data.senderId === myId) div.classList.add("self");
    else div.classList.add("other");

    if (data.text === "__retracted__") {
      div.innerHTML = `<i>${data.name} 已收回此訊息</i>`;
    } else {
      const content = data.isImage ? `<img src="${data.text}" style="max-width:200px; border-radius:6px;">` : `<div class="text">${data.text}</div>`;
      div.innerHTML = `
        ${data.senderId === myId ? `<div class="retract" onclick="retractMessage('${key}')">收回</div>` : ""}
        <div class="name">${data.name}</div>
        ${content}
        <div class="time">${formatTimeSmart(data.time)}</div>
      `;
    }

    messagesDiv.appendChild(div);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  });

  messagesRef.on("child_changed", snap => {
    const div = document.getElementById(snap.key);
    const data = snap.val();
    if (div && data.text === "__retracted__") div.innerHTML = `<i>${data.name} 已收回此訊息</i>`;
  });

  messagesRef.on("child_removed", snap => {
    const div = document.getElementById(snap.key);
    if (div) div.remove();
  });

  window.retractMessage = key => messagesRef.child(key).update({ text: "__retracted__" });

  // ----------------- 離開 / 刪除 / 邀請 / 踢人 -----------------
  window.leaveChat = () => {
    membersRef.child(myId).remove().then(() => {
      systemMessage(`${myNickname} 已離開聊天室`);
      window.location.href = "lobby.html";
    });
  };

  window.deleteChat = () => chatRef.remove().then(() => window.location.href = "lobby.html");

  window.kickUser = uid => {
    if (confirm("確定踢出這個使用者嗎？")) {
      membersRef.child(uid).remove().then(() => {
        systemMessage(`${uid} 被踢出聊天室`);
        db.ref(`users/${uid}/kickedChats/${chatId}`).set(true);
      });
    }
  };

  window.inviteUser = () => {
    const inviteName = prompt("輸入要邀請的暱稱");
    if (!inviteName) return;

    db.ref("users").orderByChild("nickname").equalTo(inviteName).once("value", snap => {
      if (!snap.exists()) { alert("找不到該使用者"); return; }
      let inviteeUid = null;
      snap.forEach(s => inviteeUid = s.key);
      const inviteId = db.ref("invitations").push().key;
      db.ref(`invitations/${inviteId}`).set({
        chatId,
        chatName,
        from: myNickname,
        toUid: inviteeUid,
        status: "pending"
      });
      alert(`已邀請 ${inviteName}`);
    });
  };

  // ----------------- 監聽收到的邀請 -----------------
  db.ref("invitations").orderByChild("toUid").equalTo(myId).on("child_added", snap => {
    const invite = snap.val();
    if (invite.status !== "pending") return;

    const container = document.createElement("div");
    container.className = "invite-popup";
    container.innerHTML = `
      <p>${invite.from} 邀請你加入聊天室 "${invite.chatName}"</p>
      <button class="accept">同意</button>
      <button class="reject">不同意</button>
    `;
    document.body.appendChild(container);

    container.querySelector(".accept").onclick = () => {
      db.ref(`chats/${invite.chatId}/members/${myId}`).set(myNickname);
      db.ref(`invitations/${snap.key}/status`).set("accepted");
      container.remove();
      systemMessage(`${myNickname} 已加入聊天室`);
    };

    container.querySelector(".reject").onclick = () => {
      db.ref(`invitations/${snap.key}/status`).set("rejected");
      container.remove();
    };
  });

  // ----------------- 訊息搜尋 -----------------
  searchInput?.addEventListener("input", e => filterElements(".msg", e.target.value));
});
