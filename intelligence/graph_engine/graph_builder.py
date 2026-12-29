"""Builds a directed multigraph so repeated transfers stay distinct."""
from __future__ import annotations

import networkx as nx
import pandas as pd

from .graph_features import prepare_transactions


def build_graph(transactions: pd.DataFrame) -> nx.MultiDiGraph:
    tx = prepare_transactions(transactions)  # validates columns first
    g = nx.MultiDiGraph()
    for row in tx.itertuples(index=False):
        g.add_edge(
            row.source_account,
            row.destination_account,
            transaction_id=row.transaction_id,
            amount=row.amount,
            timestamp=row.timestamp,
        )
    return g