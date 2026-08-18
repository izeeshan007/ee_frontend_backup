import express from 'express';
import { sendTransactionalEmail } from '../utils/mailer.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const message = String(req.body?.message || '').trim();

    if (!name || !email || !message) {
      return res.status(400).json({ success: false, error: 'Name, email and message are required.' });
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    const to = process.env.CONTACT_TO_EMAIL || process.env.SMTP_FROM || process.env.BREVO_SMTP_FROM || 'eternalessencefragrances@gmail.com';
    const safeMessage = message.replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]));
    const safeName = name.replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]));

    await sendTransactionalEmail({
      to,
      subject: `Website message from ${name}`,
      html: `
        <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.5;color:#111;">
          <h2>Eternal Essence website message</h2>
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Message:</strong></p>
          <p style="white-space:pre-line;">${safeMessage}</p>
        </div>
      `,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`
    });

    res.json({ success: true, message: 'Message sent successfully.' });
  } catch (err) {
    console.error('contact route error:', err.message || err);
    res.status(500).json({ success: false, error: 'Could not send message right now.' });
  }
});

export default router;
