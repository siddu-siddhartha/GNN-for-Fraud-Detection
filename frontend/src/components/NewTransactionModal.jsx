import { useState } from "react";
import { X } from "lucide-react";

export default function NewTransactionModal({
  isOpen,
  onClose,
  onSubmit,
  accounts = [],
}) {
  const [senderCode, setSenderCode] = useState("ACC-1001");
  const [receiverCode, setReceiverCode] = useState("ACC-9001");
  const [amount, setAmount] = useState("165000");
  const [location, setLocation] = useState("Unknown / Proxy");
  const [deviceId, setDeviceId] = useState("DEV-EMU-901");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const parsedAmount = parseFloat(amount);
    if (!senderCode.trim() || !receiverCode.trim()) {
      setError("Both sender and receiver account codes are required.");
      return;
    }
    if (senderCode.trim() === receiverCode.trim()) {
      setError("Sender and receiver accounts must be different.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        sender_code: senderCode.trim(),
        receiver_code: receiverCode.trim(),
        amount: parsedAmount,
        currency: "INR",
        location: location.trim() || null,
        device_id: deviceId.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to score transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ marginBottom: 14 }}>
          <div>
            <h3 className="card-title">Score New Transaction</h3>
            <p className="card-subtitle">
              Submit a transfer to evaluate fraud risk in the live transaction graph
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-row-2">
            <div>
              <label className="form-label">Sender Account</label>
              <input
                className="input"
                style={{ width: "100%" }}
                list="account-codes-list"
                value={senderCode}
                onChange={(e) => setSenderCode(e.target.value)}
                placeholder="ACC-1001"
              />
            </div>
            <div>
              <label className="form-label">Receiver Account</label>
              <input
                className="input"
                style={{ width: "100%" }}
                list="account-codes-list"
                value={receiverCode}
                onChange={(e) => setReceiverCode(e.target.value)}
                placeholder="ACC-9001"
              />
            </div>
          </div>

          <datalist id="account-codes-list">
            {accounts.map((a) => (
              <option key={a.id} value={a.account_code}>
                {a.owner_name || a.account_code}
              </option>
            ))}
          </datalist>

          <div className="form-row-2">
            <div>
              <label className="form-label">Amount (INR)</label>
              <input
                className="input mono"
                style={{ width: "100%" }}
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Device ID</label>
              <input
                className="input mono"
                style={{ width: "100%" }}
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="DEV-MOB-101"
              />
            </div>
          </div>

          <div>
            <label className="form-label">Location</label>
            <input
              className="input"
              style={{ width: "100%" }}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Mumbai, IN"
            />
          </div>

          {error && (
            <div style={{ color: "#f87171", fontSize: 12.5 }}>{error}</div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
              marginTop: 6,
            }}
          >
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Scoring..." : "Submit & Score"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
