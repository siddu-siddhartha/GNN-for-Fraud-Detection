"""
Graph Attention Network (GAT) for fraud node/edge classification.

Intended as the upgrade path from GCN: attention weights let the model
learn which neighboring accounts matter most when scoring fraud risk,
which is also useful for the "why was it flagged" explanations.
"""
try:
    import torch
    import torch.nn.functional as F
    from torch import nn
    from torch_geometric.nn import GATConv

    TORCH_AVAILABLE = True

    class GATFraudDetector(nn.Module):
        """
        2-layer GAT that outputs a fraud probability per node (account).
        """

        def __init__(
            self,
            in_channels: int,
            hidden_channels: int = 64,
            heads: int = 4,
            dropout: float = 0.3,
        ):
            super().__init__()
            self.conv1 = GATConv(in_channels, hidden_channels, heads=heads, dropout=dropout)
            self.conv2 = GATConv(hidden_channels * heads, hidden_channels, heads=1, dropout=dropout)
            self.classifier = nn.Linear(hidden_channels, 1)
            self.dropout = dropout

        def forward(self, x, edge_index, return_attention_weights: bool = False):
            x, attn1 = self.conv1(x, edge_index, return_attention_weights=True)
            x = F.elu(x)
            x = F.dropout(x, p=self.dropout, training=self.training)
            x, attn2 = self.conv2(x, edge_index, return_attention_weights=True)
            x = F.elu(x)
            embeddings = x
            logits = self.classifier(x).squeeze(-1)
            if return_attention_weights:
                return embeddings, logits, (attn1, attn2)
            return embeddings, logits

except ImportError:  # pragma: no cover - exercised when torch/PyG missing
    TORCH_AVAILABLE = False

    class GATFraudDetector:  # type: ignore
        """Stub used when torch / torch_geometric are not installed."""

        def __init__(self, *args, **kwargs):
            raise ImportError(
                "torch and torch_geometric are required to use GATFraudDetector. "
                "Install them with: pip install torch torch_geometric"
            )
