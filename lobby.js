window.addEventListener("DOMContentLoaded", () => {
  const nameInput = document.getElementById("nameInput");
  const chatListDiv = document.getElementById("chatList");
  const searchChatInput = document.getElementById("searchChat");

  // 取得或建立使用者 UID
  const uid = localStorage.getItem("uid") || Date.now().toString();
  localStorage.setItem("uid", uid);

  // 暱稱
  let nickname = localStorage.getItem("nickname") || "";
  nameInput.value = nickname;

  // 將暱稱存入 Firebase users
  db.ref(`users/${uid}`).update({ nickname });

  // 監聽暱稱修改
  nameInput.addEventListener("change", () => {
    nickname = nameInput.value.trim() || "訪客";
    localStorage.setItem("nickname", nickname);
    db.ref(`users/${uid}`).update({ nickname });
  });

  // ----------------- 監聽邀請 -----------------
  db.ref("invitations").orderByChild("toUid").equalTo(uid).on("child_added", snap => {
    const invite = snap.val();
    if (invite.status !== "pending") return;

    // 建立邀請彈窗
    const container = document.createElement("div");
    container.className = "invite-popup";
    container.innerHTML = `
      <p>${invite.from} 邀請你加入聊天室 "${invite.chatName}"</p>
      <button class="accept">同意</button>
      <button class="reject">不同意</button>
    `;
    document.body.appendChild(container);

    container.querySelector(".accept").onclick = () => {
      // 加入聊天室
      db.ref(`chats/${invite.chatId}/members/${uid}`).set(nickname || "訪客");
      db.ref(`invitations/${snap.key}/status`).set("accepted");
      container.remove();
      alert(`你已加入聊天室 "${invite.chatName}"`);
    };

    container.querySelector(".reject").onclick = () => {
      db.ref(`invitations/${snap.key}/status`).set("rejected");
      container.remove();
    };
  });

  // ----------------- 顯示聊天室列表 -----------------
  function renderChatList(chats) {
    chatListDiv.innerHTML = "";
    Object.entries(chats || {}).forEach(([chatId, chat]) => {
      if (chat.members && chat.members[uid]) { // 只顯示自己在的聊天室
        const div = document.createElement("div");
        div.className = "chat-item";
        div.dataset.chatId = chatId;
        div.innerHTML = `
          <span>${chat.name}</span>
          <button onclick="enterChat('${chatId}', '${chat.name}')">進入</button>
        `;
        chatListDiv.appendChild(div);
      }
    });
  }

  // 監聽所有聊天室
  db.ref("chats").on("value", snap => renderChatList(snap.val()));

  // ----------------- 新增聊天室 -----------------
  window.createChat = () => {
    const chatName = prompt("輸入聊天室名稱");
    if (!chatName) return;
    const chatId = db.ref("chats").push().key;
    db.ref(`chats/${chatId}`).set({
      name: chatName,
      members: { [uid]: nickname || "訪客" }
    });
  };

  // ----------------- 搜尋聊天室 -----------------
  searchChatInput.addEventListener("input", e => {
    const keyword = e.target.value.trim().toLowerCase();
    Array.from(chatListDiv.children).forEach(div => {
      div.style.display = div.innerText.toLowerCase().includes(keyword) ? "" : "none";
    });
  });

  // ----------------- 進入聊天室 -----------------
  window.enterChat = (chatId, chatName) => {
    localStorage.setItem("chatId", chatId);
    localStorage.setItem("chatName", chatName);
    window.location.href = "chat.html";
  };

  // ----------------- 被踢出處理 -----------------
  db.ref(`users/${uid}/kickedChats`).on("child_added", snap => {
    const kickedChatId = snap.key;
    if (localStorage.getItem("chatId") === kickedChatId) {
      alert("你已被踢出此聊天室！");
      localStorage.removeItem("chatId");
      window.location.reload();
    } else {
      // 直接移除大廳列表中的聊天室
      const div = chatListDiv.querySelector(`[data-chat-id='${kickedChatId}']`);
      if (div) div.remove();
    }
  });

});
