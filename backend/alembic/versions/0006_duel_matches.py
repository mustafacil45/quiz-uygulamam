"""canli duello sonuclari: duel_matches

Revision ID: 0006_duel_matches
Revises: 0005_add_user_avatar
Create Date: 2026-12-12 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

revision = '0006_duel_matches'
down_revision = '0005_add_user_avatar'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'duel_matches',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('quiz_id', sa.Integer(), sa.ForeignKey('quizzes.id', ondelete='SET NULL'), nullable=True),
        sa.Column('mode', sa.String(16), nullable=False),
        sa.Column('player1_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('player2_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('player1_score', sa.Integer(), server_default='0'),
        sa.Column('player2_score', sa.Integer(), server_default='0'),
        sa.Column('player1_correct', sa.Integer(), server_default='0'),
        sa.Column('player2_correct', sa.Integer(), server_default='0'),
        sa.Column('question_count', sa.Integer(), server_default='0'),
        sa.Column('winner_id', sa.Integer(), nullable=True),
        sa.Column('end_reason', sa.String(16), server_default='normal'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_duel_matches_id', 'duel_matches', ['id'])
    op.create_index('ix_duel_matches_player1_id', 'duel_matches', ['player1_id'])
    op.create_index('ix_duel_matches_player2_id', 'duel_matches', ['player2_id'])


def downgrade():
    op.drop_index('ix_duel_matches_player2_id', 'duel_matches')
    op.drop_index('ix_duel_matches_player1_id', 'duel_matches')
    op.drop_index('ix_duel_matches_id', 'duel_matches')
    op.drop_table('duel_matches')
