// Global state variables for the application data
const api_url = 'https://randomuser.me/api/';
let current_gender = 'all';
let current_channel = 'general';

let app_state = {
    chat_users: [],
    owner: null,
    mods: [],
    members: []
};

let is_fetching_chat = false;
let is_fetching_sidebar = false;

const owner_container = document.getElementById('owner_container');
const mods_container = document.getElementById('mods_container');
const members_container = document.getElementById('members_container');
const chat_messages = document.getElementById('chat_messages');
const self_profile_container = document.getElementById('self_profile_container');
const sidebar_content = document.getElementById('sidebar_content');

const loader_overlay = document.getElementById('loading_overlay');
const chat_error = document.getElementById('chat_error');
const sidebar_error = document.getElementById('sidebar_error');

const refresh_chat_btn = document.getElementById('refresh_chat_btn');
const refresh_sidebar_btn = document.getElementById('refresh_sidebar_btn');
const filter_btns = document.querySelectorAll('.filter_btn');
const modal = document.getElementById('user_modal');
const close_modal_btn = document.getElementById('close_modal');

const api_status_dot = document.getElementById('api_status_dot');
const api_status_text = document.getElementById('api_status_text');

// Updates the visual API connection status indicator
function update_api_status(is_online) {
    api_status_dot.className = 'status_dot ' + (is_online ? 'online' : 'offline');
    api_status_text.textContent = is_online ? 'API Connected' : 'API Disconnected';
    api_status_text.style.color = is_online ? 'var(--online-color)' : 'var(--error-color)';
}

// Fetches random user data for the chat area
async function fetch_chat() {
    if (is_fetching_chat || current_channel === 'announcements') return;
    is_fetching_chat = true;

    chat_error.style.display = 'none';
    chat_messages.style.display = 'block';
    chat_messages.innerHTML = '';

    try {
        if (!app_state.owner) throw new Error("Owner data missing");

        const res = await fetch(`${api_url}?results=4`);
        if (!res.ok) throw new Error("Rate Limit");

        const data = await res.json();
        app_state.chat_users = data.results;
        update_api_status(true);
        render_chat();
    } catch (error) {
        update_api_status(false);
        chat_messages.style.display = 'none';
        chat_error.style.display = 'flex';
    } finally {
        is_fetching_chat = false;
    }
}

// Fetches user data for the right sidebar roles
async function fetch_sidebar(gender = 'all', full_refresh = false) {
    if (is_fetching_sidebar) return;
    is_fetching_sidebar = true;

    current_gender = gender;
    loader_overlay.style.display = 'flex';
    sidebar_error.style.display = 'none';
    sidebar_content.style.display = 'block';

    try {
        const promises = [];

        if (full_refresh || !app_state.owner) {
            promises.push(
                fetch(`${api_url}?results=1`).then(res => {
                    if (!res.ok) throw new Error();
                    return res.json();
                }).then(data => {
                    let user = data.results[0];
                    user.name.first = "Kyle";
                    user.name.last = "Duran";
                    user.login.username = "OwnerKyle";
                    return user;
                })
            );
            promises.push(
                fetch(`${api_url}?results=2`).then(res => {
                    if (!res.ok) throw new Error();
                    return res.json();
                }).then(data => {
                    let mods = data.results;
                    mods[0].name.first = "Almira Joy";
                    mods[0].name.last = "Beldua";
                    mods[1].name.first = "Kerby";
                    mods[1].name.last = "Castro";
                    return mods;
                })
            );
        } else {
            promises.push(Promise.resolve(app_state.owner));
            promises.push(Promise.resolve(app_state.mods));
        }

        const member_query = gender === 'all' ? `?results=10` : `?results=10&gender=${gender}`;
        promises.push(
            fetch(api_url + member_query).then(res => {
                if (!res.ok) throw new Error();
                return res.json();
            }).then(data => data.results)
        );

        const [owner_data, mods_data, members_data] = await Promise.all(promises);

        app_state.owner = owner_data;
        app_state.mods = mods_data;
        app_state.members = members_data;

        update_api_status(true);
        render_sidebar();
        loader_overlay.style.display = 'none';

        if (full_refresh) {
            document.getElementById('announcement_badge').style.display = 'inline-block';
        }
    } catch (error) {
        update_api_status(false);
        loader_overlay.style.display = 'none';
        sidebar_content.style.display = 'none';
        sidebar_error.style.display = 'flex';
        app_state.owner = null;
    } finally {
        is_fetching_sidebar = false;
    }
}

// Renders the right sidebar member list DOM elements
function render_sidebar() {
    owner_container.innerHTML = '';
    mods_container.innerHTML = '';
    members_container.innerHTML = '';
    self_profile_container.innerHTML = '';

    owner_container.appendChild(create_card(app_state.owner, 'Owner', true));
    app_state.mods.forEach(mod => mods_container.appendChild(create_card(mod, 'Moderator', false)));
    app_state.members.forEach(member => members_container.appendChild(create_card(member, 'Member', false)));

    const self_profile = document.createElement('div');
    self_profile.className = 'self_profile';
    self_profile.innerHTML = `
        <div class="avatar_wrapper small">
            <img src="${app_state.owner.picture.thumbnail}" class="member_avatar" alt="Self">
            <div class="status_indicator online"></div>
        </div>
        <div class="self_info">
            <span class="self_name">${app_state.owner.name.first} ${app_state.owner.name.last}</span>
            <span class="self_id">#${app_state.owner.login.salt.substring(0, 4)}</span>
        </div>
    `;
    self_profile.addEventListener('click', () => show_profile(app_state.owner));
    self_profile_container.appendChild(self_profile);
}

// Generates a single member card element
function create_card(user, role_name, is_owner) {
    const card = document.createElement('div');
    card.className = 'member_card';
    const full_name = `${user.name.first} ${user.name.last}`;
    const name_color = is_owner ? 'var(--brand-color)' : (role_name === 'Moderator' ? '#e67e22' : 'var(--text-muted)');

    card.innerHTML = `
        <div class="avatar_wrapper">
            <img src="${user.picture.thumbnail}" class="member_avatar" alt="${full_name}">
            <div class="status_indicator"></div>
        </div>
        <div class="member_info">
            <span class="member_name" style="color: ${name_color}; font-weight: bold;">${full_name}</span>
            <span class="member_sub">${role_name} &bull; ${user.location.country}</span>
        </div>
    `;
    card.addEventListener('click', () => show_profile(user));
    return card;
}

// Renders the dynamic chat messages in the center area
function render_chat() {
    if (!app_state.owner || app_state.chat_users.length < 4) return;

    chat_messages.innerHTML = '';

    const convo = [
        { user: app_state.chat_users[0], msg: "Hey guys! Has anyone figured out how the new refresh buttons work?" },
        { user: app_state.chat_users[1], msg: "Yeah, it is pretty simple so just click the little circular arrow at the top right of this chat to get new people." },
        { user: app_state.chat_users[2], msg: "Oh cool. And the other refresh button on the right sidebar updates the member list and the bottom left profile?" },
        { user: app_state.owner, msg: "Exactly! Just keep in mind that the Random User Generator API limits how fast you can click them so pace yourself or the status indicator will turn red.", is_owner: true },
        { user: app_state.chat_users[3], msg: "Good to know. By the way, try clicking on anyone's profile picture here or on the sidebar to see their info card." },
        { user: app_state.owner, msg: "Also, you can check <span class='channel_link' style='color:var(--brand-color); cursor:pointer; font-weight:600;'>#announcements</span> to see the full list of all the features and how to use them!", is_owner: true }
    ];

    let time = 10;
    convo.forEach(chat => {
        const entry = document.createElement('div');
        entry.className = 'message_entry';
        const full_name = `${chat.user.name.first} ${chat.user.name.last}`;
        const tag = chat.is_owner ? `<span class="bot_tag" style="background:var(--brand-color);">OWNER</span>` : '';
        const name_color = chat.is_owner ? `color: var(--brand-color);` : ``;

        entry.innerHTML = `
            <img src="${chat.user.picture.large}" class="msg_avatar" alt="Avatar">
            <div class="msg_content">
                <span class="author_wrapper">
                    <span class="msg_author" style="${name_color}">${full_name} ${tag}</span>
                    <span class="timestamp">Today at 9:${time} AM</span>
                </span>
                <p class="msg_text">${chat.msg}</p>
            </div>
        `;

        // Setup profile click listeners
        entry.querySelector('.msg_avatar').addEventListener('click', () => show_profile(chat.user));
        entry.querySelector('.msg_author').addEventListener('click', () => show_profile(chat.user));

        // Setup channel link listener if it exists in the message
        const channel_link = entry.querySelector('.channel_link');
        if (channel_link) {
            channel_link.addEventListener('click', () => switch_channel('announcements'));
        }

        chat_messages.appendChild(entry);
        time += 2;
    });
}

// Renders the static announcements changelog message
function render_announcements() {
    chat_messages.innerHTML = '';
    const entry = document.createElement('div');
    entry.className = 'message_entry';
    const full_name = `${app_state.owner.name.first} ${app_state.owner.name.last}`;

    entry.innerHTML = `
        <img src="${app_state.owner.picture.large}" class="msg_avatar" alt="Avatar">
        <div class="msg_content">
            <span class="author_wrapper">
                <span class="msg_author" style="color: var(--brand-color);">${full_name} <span class="bot_tag" style="background:var(--brand-color);">OWNER</span></span>
                <span class="timestamp">Just now</span>
            </span>
            <div class="changelog_card">
                <h1 class="changelog_title">Discordn't V1.0.0 Update 🎉</h1>
                <span class="changelog_date">Here is a breakdown of all the features and how to use them:</span>
                
                <h2 class="changelog_heading">✨ Visual Customization</h2>
                <ul class="changelog_list">
                    <li><strong>Light & Dark Mode:</strong> Toggle your preferred viewing mode using the button in the bottom left corner.</li>
                    <li><strong>ROYGBIV Accent Colors:</strong> Choose from 7 different brand colors in the palette picker (bottom left) to instantly customize UI highlights, buttons, and owner tags.</li>
                </ul>

                <h2 class="changelog_heading">👥 Dynamic Profiles & Modals</h2>
                <ul class="changelog_list">
                    <li><strong>Endless Identities:</strong> The API automatically generates random profiles with unique names, pictures, and locations.</li>
                    <li><strong>Interactive Profile Modals:</strong> Click on any user's avatar or name (inside the chat, sidebar, or bottom left profile) to open a pop-up modal displaying detailed contact info, formatted birthdays, and full addresses.</li>
                    <li><strong>Static Role Locking:</strong> The Owner (Kyle Duran) and Moderators have locked names, but their profile pictures and details still change dynamically on global refresh.</li>
                </ul>

                <h2 class="changelog_heading">⚙️ Utilities & Controls</h2>
                <ul class="changelog_list">
                    <li><strong>Independent Refresh Buttons:</strong> Use the circular arrow (↻) at the top right of the chat to get new chat participants, or the one above the member list to fetch a new server roster without disrupting the other.</li>
                    <li><strong>Member Filtering:</strong> Use the "All", "Male", or "Female" toggle buttons above the member list to instantly sort the server members.</li>
                    <li><strong>Mobile Responsiveness:</strong> Viewing on a smaller screen? Use the top navigation buttons to slide out the channel and member sidebars seamlessly.</li>
                </ul>

                <h2 class="changelog_heading">🛡️ API Safeguards & Error Handling</h2>
                <ul class="changelog_list">
                    <li><strong>Live API Status:</strong> A handy indicator above the member list shows whether you are successfully connected to the API (Green) or if it disconnected (Red).</li>
                    <li><strong>Rate Limit Protection:</strong> If you refresh too quickly, the API will temporarily block requests. Instead of breaking the page, custom error screens will safely display in the chat or sidebar until the cooldown finishes.</li>
                </ul>
            </div>
        </div>
    `;
    entry.querySelector('.msg_avatar').addEventListener('click', () => show_profile(app_state.owner));
    entry.querySelector('.msg_author').addEventListener('click', () => show_profile(app_state.owner));
    chat_messages.appendChild(entry);
}

// Handles channel switching and UI updates
function switch_channel(channel_id) {
    current_channel = channel_id;
    document.querySelectorAll('.channel').forEach(c => c.classList.remove('active'));

    const active_btn = document.querySelector(`[data-channel="${channel_id}"]`);
    if (active_btn) active_btn.classList.add('active');

    document.getElementById('current_channel_name').textContent = channel_id;
    document.querySelector('.mobile_title').textContent = '# ' + channel_id;
    document.getElementById('input_placeholder').textContent = `Message #${channel_id}`;
    document.getElementById('welcome_h1').textContent = `Welcome to #${channel_id}!`;
    document.getElementById('welcome_p').textContent = `This is the start of the #${channel_id} channel.`;

    if (channel_id === 'announcements') {
        document.getElementById('announcement_badge').style.display = 'none';
        refresh_chat_btn.style.visibility = 'hidden';
        render_announcements();
    } else {
        refresh_chat_btn.style.visibility = 'visible';
        fetch_chat();
    }
}

document.querySelectorAll('.channel[data-channel]').forEach(btn => {
    btn.addEventListener('click', () => switch_channel(btn.dataset.channel));
});

// Populates and opens the user profile modal
function show_profile(user) {
    const dob = new Date(user.dob.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const address = `${user.location.street.number} ${user.location.street.name}, ${user.location.city}, ${user.location.country}`;

    document.getElementById('modal_img').src = user.picture.large;
    document.getElementById('modal_name').textContent = `${user.name.first} ${user.name.last}`;
    document.getElementById('modal_tag').textContent = `${user.login.username}#${user.login.salt.substring(0, 4)}`;
    document.getElementById('modal_email').textContent = user.email;
    document.getElementById('modal_phone').textContent = user.phone;
    document.getElementById('modal_dob').textContent = dob;
    document.getElementById('modal_address').textContent = address;

    modal.style.display = 'flex';
}

// Handles closing the modal pop-up
close_modal_btn.addEventListener('click', () => modal.style.display = 'none');
window.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
});

// Initializes the application theme from local storage
const saved_theme = localStorage.getItem('theme');
if (saved_theme === 'light') {
    document.body.classList.add('light-mode');
    document.getElementById('theme_toggle').textContent = '🌙 Dark Mode';
}

// Toggles between light and dark mode themes
document.getElementById('theme_toggle').addEventListener('click', (e) => {
    document.body.classList.toggle('light-mode');
    const is_light = document.body.classList.contains('light-mode');
    e.target.textContent = is_light ? '🌙 Dark Mode' : '☀️ Light Mode';
    localStorage.setItem('theme', is_light ? 'light' : 'dark');
});

// Initializes the accent color from local storage
const saved_color = localStorage.getItem('accent_color') || '#ed4245';
document.documentElement.style.setProperty('--brand-color', saved_color);
document.querySelectorAll('.color_btn').forEach(b => {
    b.classList.remove('active_color');
    if (b.getAttribute('data-color') === saved_color) {
        b.classList.add('active_color');
    }
});

// Handles the selection of a new accent color
document.querySelectorAll('.color_btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const color = e.target.getAttribute('data-color');
        document.documentElement.style.setProperty('--brand-color', color);
        document.querySelectorAll('.color_btn').forEach(b => b.classList.remove('active_color'));
        e.target.classList.add('active_color');
        localStorage.setItem('accent_color', color);
        if (current_channel === 'announcements') render_announcements();
        else render_chat();
        render_sidebar();
    });
});

// Toggles the collapsible channel categories
document.querySelectorAll('.category_title').forEach(header => {
    header.addEventListener('click', () => header.parentElement.classList.toggle('collapsed'));
});

// Handles the member list gender filter buttons
filter_btns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        filter_btns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        fetch_sidebar(e.target.dataset.gender, false);
    });
});

// Event listeners for the independent refresh buttons
refresh_chat_btn.addEventListener('click', () => fetch_chat());
refresh_sidebar_btn.addEventListener('click', () => fetch_sidebar(current_gender, true));

// Toggles the mobile sidebars open and closed
document.getElementById('mobile_channels_btn').addEventListener('click', () => {
    document.getElementById('channel_sidebar').classList.toggle('open');
    document.getElementById('member_sidebar').classList.remove('open');
    document.getElementById('mobile_channels_btn').classList.toggle('active');
    document.getElementById('mobile_members_btn').classList.remove('active');
});

document.getElementById('mobile_members_btn').addEventListener('click', () => {
    document.getElementById('member_sidebar').classList.toggle('open');
    document.getElementById('channel_sidebar').classList.remove('open');
    document.getElementById('mobile_members_btn').classList.toggle('active');
    document.getElementById('mobile_channels_btn').classList.remove('active');
});

// Initializes the application data on initial load
async function init() {
    await fetch_sidebar('all', true);
    await fetch_chat();
}

init();