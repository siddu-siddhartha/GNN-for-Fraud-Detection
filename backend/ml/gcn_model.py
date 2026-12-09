"""
Graph Convolutional Network (GCN) for fraud node/edge classification.

Requires torch + torch_geometric. These are optional dependencies -
if unavailable, `TORCH_AVAILABLE` is False and `prediction.py` falls back
to a heuristic scorer so the rest of the app keeps working.
"""
try:
    import torch
    import torch.nn.functional as F
    from torch import nn
    from torch_geometric.nn import GCNConv

    TORCH_AVAILABLE = True

    class GCNFraudDetector(nn.Module):
        """
        2-layer GCN that outputs a fraud probability per node (account).

        Node embeddings are later combined (sender + receiver) to score
        individual transactions (edges) in `prediction.py`.
        """

        def __init__(self, in_channels: int, hidden_channels: int = 64, dropout: float = 0.3):
            super().__init__()
            self.conv1 = GCNConv(in_channels, hidden_channels)
            self.conv2 = GCNConv(hidden_channels, hidden_channels)
            self.classifier = nn.Linear(hidden_channels, 1)
            self.dropout = dropout

        def forward(self, x, edge_index):
            x = self.conv1(x, edge_index)
            x = F.relu(x)
            x = F.dropout(x, p=self.dropout, training=self.training)
            x = self.conv2(x, edge_index)
            x = F.relu(x)
            embeddings = x
            logits = self.classifier(x).squeeze(-1)
            return embeddings, logits

except ImportError:  # pragma: no cover - exercised when torch/PyG missing
    TORCH_AVAILABLE = False

    class GCNFraudDetector:  # type: ignore
        """Stub used when torch / torch_geometric are not installed."""

        def __init__(self, *args, **kwargs):
            raise ImportError(
                "torch and torch_geometric are required to use GCNFraudDetector. "
                "Install them with: pip install torch torch_geometric"
            )
