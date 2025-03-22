let socket = null;
let userListTimeout = null;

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
        sendUserListRequest();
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

function sendUserListRequest() {
    const senderId = getUserId();
    socket.send(JSON.stringify({ type: "user_list_request", sender_id: senderId }));
    userListTimeout = setTimeout(() => {
        console.log("Resending user_list_request due to timeout");
        sendUserListRequest();
    }, 200);
}

function getUserId() {
    return sessionStorage.getItem("user_id");
}

function handleMessage(message) {
    switch (message.type) {
        case "user_list_response":
            console.log("Received user_list_response:", message);
            clearTimeout(userListTimeout);
            displayOnlineUsers(JSON.parse(message.content));
            break;
        case "chat":
            displayMessage(message);
            break;
        case "status_update":
            handleStatusUpdate(message);
            break;
        case "typing_start":
            showTypingIndicator(message.sender_id);
            break;
        case "typing_end":
            hideTypingIndicator(message.sender_id);
            break;
        case "messages_read":
            markMessagesAsRead(message.sender_id, message.receiver_id);
            break;
        case "chat_entered":
            notifyChatEntered(message.sender_id, message.receiver_id);
            break;
        case "unread_count":
            updateUnreadCount(message.receiver_id, parseInt(message.content));
            break;
        case "error":
            displayError(message.content);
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

function handleStatusUpdate(message) {
    if (message.content === "online") {
        addUserToOnlineList({ id: message.sender_id });
    } else if (message.content === "offline") {
        removeUserFromOnlineList({ id: message.sender_id });
    }
}

function showTypingIndicator(userId) {
    const typingIndicator = document.getElementById("typing-indicator");
    typingIndicator.textContent = `User ${userId} is typing...`;
    typingIndicator.style.display = "block";
}

function hideTypingIndicator(userId) {
    const typingIndicator = document.getElementById("typing-indicator");
    typingIndicator.style.display = "none";
}

function markMessagesAsRead(senderId, receiverId) {
    // Implement logic to mark messages as read
}

function notifyChatEntered(senderId, receiverId) {
    // Implement logic to notify that a chat has been entered
}

function updateUnreadCount(receiverId, count) {
    // Implement logic to update unread message count
}

function displayError(errorMessage) {
    console.error("Error:", errorMessage);
}