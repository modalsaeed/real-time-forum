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
        // Send a message to get the list of online users
        socket.send(JSON.stringify({ type: "get_online_users" }));
    };

    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleMessage(message);
    };

    socket.onclose = () => {
        console.log("WebSocket connection closed");
    };

    socket.onerror = (error) => {
        console.error("WebSocket error:", error);
    };
}

function handleMessage(message) {
    switch (message.type) {
        case "online_users":
            displayOnlineUsers(message.users);
            break;
        case "chat":
            displayMessage(message);
            break;
        case "user_online":
            addUserToOnlineList(message.user);
            break;
        case "user_offline":
            removeUserFromOnlineList(message.user);
            break;
        default:
            console.warn("Unknown message type:", message.type);
    }
}

function displayOnlineUsers(users) {
    const onlineUsersList = document.getElementById("online-users");
    onlineUsersList.innerHTML = users.map(user => `
        <li onclick="startChat('${user.id}')">${user.username}</li>
    `).join('');
}

function addUserToOnlineList(user) {
    const onlineUsersList = document.getElementById("online-users");
    const userElement = document.createElement("li");
    userElement.textContent = user.username;
    userElement.onclick = () => startChat(user.id);
    onlineUsersList.appendChild(userElement);
}

function removeUserFromOnlineList(user) {
    const onlineUsersList = document.getElementById("online-users");
    const userElements = onlineUsersList.getElementsByTagName("li");
    for (let i = 0; i < userElements.length; i++) {
        if (userElements[i].textContent === user.username) {
            onlineUsersList.removeChild(userElements[i]);
            break;
        }
    }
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