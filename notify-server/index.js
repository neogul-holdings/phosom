const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const MM_WEBHOOK_URL = process.env.MM_WEBHOOK_URL;
const GITLAB_SECRET = process.env.GITLAB_SECRET;
const PORT = process.env.NOTIFY_SERVER_PORT || 5000;

// ── Mattermost 전송 ───────────────────────────────────────────
async function sendToMattermost(message, color = '#3498db') {
    try {
        await axios.post(MM_WEBHOOK_URL, {
            attachments: [{
                color,
                text: message
            }]
        });
    } catch (err) {
        console.error('❌ Mattermost 전송 에러:', err.response?.data || err.message);
    }
}
// ── GitLab Webhook 수신 ───────────────────────────────────────
app.post('/api/webhook/gitlab', async (req, res) => {

    if (GITLAB_SECRET && req.headers['x-gitlab-token'] !== GITLAB_SECRET) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const payload = req.body;
    const objectKind = payload.object_kind;

    try {
        // ── MR 이벤트 ─────────────────────────────────────────
        if (objectKind === 'merge_request') {
            const mr = payload.object_attributes;
            const author = payload.user?.name || '알 수 없음';
            const action = mr.action;

            // MR 생성
            if (action === 'open') {
                const message =
                    `### 🆕 ${author}님의 MR이 등록됐어요!\n` +
                    `- **작성자**: ${author}\n` +
                    `- **제목**: ${mr.title}\n` +
                    `- **브랜치**: \`${mr.source_branch}\` → \`${mr.target_branch}\`\n` +
                    `- 🔗 [MR 보러가기](${mr.url})`;

                await sendToMattermost(message, '#3498db');
            }

            // MR Approve
            if (action === 'approved') {
                const message =
                    `### ✅ ${author}님의 MR이 Approve됐어요!\n` +
                    `- **승인자**: ${author}\n` +
                    `- **제목**: ${mr.title}\n` +
                    `- 🔗 [MR 보러가기](${mr.url})`;

                await sendToMattermost(message, '#2ecc71');
            }

            // MR 머지
            if (action === 'merge' || action === 'merged') {
                const message =
                    `### 🎉 ${author}님의 MR이 성공적으로 머지됐어요!\n` +
                    `- **머지한 사람**: ${author}\n` +
                    `- **제목**: ${mr.title}\n` +
                    `- 🔗 [MR 보러가기](${mr.url})`;

                await sendToMattermost(message, '#9b59b6');
            }
        }

        // ── 코멘트 ────────────────────────────────────────────
        if (objectKind === 'note') {
            const note = payload.object_attributes;
            const author = payload.user?.name || '알 수 없음';
            const noteType = note.noteable_type;

            if (noteType === 'MergeRequest') {
                const mr = payload.merge_request;
                const message =
                    `### 💬 MR에 코멘트가 달렸어요!\n` +
                    `- **작성자**: ${author}\n` +
                    `- **MR 제목**: ${mr.title}\n` +
                    `- **내용**: ${note.note}\n` +
                    `- 🔗 [코멘트 보러가기](${note.url})`;

                await sendToMattermost(message, '#f39c12');
            }
        }

        res.status(200).json({ ok: true });

    } catch (err) {
        console.error('Mattermost 전송 실패:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// ── 헬스체크 ──────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'UP' });
});

app.listen(PORT, () => {
    console.log(`Notify server running on port ${PORT}`);
});
