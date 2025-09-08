const axios = require("axios");
require("dotenv").config();

class Logger {
  constructor() {
    this.baseURL = "http://20.244.56.144/evaluation-service/logs";
    this.token = null;
  }

  // Fetch fresh token from Auth API
  async getToken() {
    if (this.token) return this.token;

    const authRes = await axios.post("http://20.244.56.144/evaluation-service/auth", {
      email: process.env.EMAIL,
      name: process.env.NAME,
      rollNo: process.env.ROLLNO,
      accessCode: process.env.ACCESSCODE,
      clientID: process.env.CLIENTID,
      clientSecret: process.env.CLIENTSECRET
    });

    this.token = authRes.data.access_token;
    return this.token;
  }

  async log(stack, level, pkg, message) {
    try {
      const token = await this.getToken();
      const res = await axios.post(
        this.baseURL,
        { stack, level, package: pkg, message },
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
      console.log("✅ Log sent:", res.data.message);
    } catch (err) {
      console.error("❌ Failed to send log:", err.response?.data || err.message);
    }
  }
}

module.exports = Logger;
