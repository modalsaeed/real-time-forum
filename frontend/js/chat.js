let socket = null;

function initializeChat() {
    const token = sessionStorage.getItem("token");
    if (!token) {
        alert("You need to be logged in to use the chat.");
        navigateTo("login");
        return;
    }

    socket = new WebSocket(`ws://localhost:8080/api/chat`);

    socket.onopen = () => {
        console.log("WebSocket connection established");
    };

    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        displayMessage(message);
    };

    socket.onclose = () => {
        console.log("WebSocket connection closed");
    };

    socket.onerror = (error) => {
        console.error("WebSocket error:", error);
    };

    fetchOnlineUsers();
}

function fetchOnlineUsers() {
    const token = sessionStorage.getItem("token");
    fetch(`${API_BASE_URL}users/online`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${token}` }
    })
    .then(response => response.json())
    .then(users => {
        const onlineUsersList = document.getElementById("online-users");
        onlineUsersList.innerHTML = users.map(user => `
            <li onclick="startChat('${user.id}')">${user.username}</li>
        `).join('');
    })
    .catch(error => {
        console.error("Error fetching online users:", error);
    });
}

function startChat(userId) {
    const chatWindow = document.getElementById("chat-window");
    chatWindow.dataset.userId = userId;
    document.getElementById("messages-container").innerHTML = "";
}

function sendMessage() {
    const messageInput = document.getElementById("message-input");
    const message = messageInput.value;
    const userId = document.getElementById("chat-window").dataset.userId;

    if (message && userId) {
        const msg = {
            receiver_id: userId,
            content: message,
            type: "chat"
        };
        socket.send(JSON.stringify(msg));
        messageInput.value = "";
        displayMessage(msg, true);
    }
}

function displayMessage(message, isOwnMessage = false) {
    const messagesContainer = document.getElementById("messages-container");
    const messageElement = document.createElement("div");
    messageElement.classList.add("chat-message");
    if (isOwnMessage) {
        messageElement.classList.add("own-message");
    }
    messageElement.textContent = message.content;
    messagesContainer.appendChild(messageElement);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}