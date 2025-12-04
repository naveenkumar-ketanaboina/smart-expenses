from rest_framework import serializers
from django.contrib.auth.models import User

from .models import (
    Profile,
    Group,
    GroupMember,
    Expense,
    ExpenseSplit,
    Settlement,
    Notification,
)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email"]


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Profile
        fields = ["user", "display_name"]


class GroupMemberSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = GroupMember
        fields = ["id", "user", "role"]


class ExpenseSplitSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = ExpenseSplit
        fields = ["id", "user", "share_amount"]


class ExpenseSerializer(serializers.ModelSerializer):
    paid_by = UserSerializer(read_only=True)
    splits = ExpenseSplitSerializer(many=True, read_only=True)

    class Meta:
        model = Expense
        fields = [
            "id",
            "description",
            "amount",
            "category",
            "date",
            "paid_by",
            "split_type",
            "splits",
        ]


class SettlementSerializer(serializers.ModelSerializer):
    from_user = UserSerializer(read_only=True)
    to_user = UserSerializer(read_only=True)

    class Meta:
        model = Settlement
        fields = ["id", "from_user", "to_user", "amount", "settled_at"]


class NotificationSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(source="group.name", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "type",
            "message",
            "group",
            "group_name",
            "created_at",
            "is_read",
        ]


class GroupSerializer(serializers.ModelSerializer):
    members = GroupMemberSerializer(many=True, source="memberships")
    expenses = ExpenseSerializer(many=True)
    settlements = SettlementSerializer(many=True, read_only=True)
    balances = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = [
            "id",
            "name",
            "description",
            "members",
            "expenses",
            "settlements",
            "balances",
        ]

    def get_balances(self, obj):
        from collections import defaultdict

        balances = defaultdict(float)

        # Initialize all members to 0
        for m in obj.memberships.select_related("user"):
            balances[m.user.username] = 0.0

        # Apply expenses: who paid vs who owes
        for expense in (
            obj.expenses.select_related("paid_by").prefetch_related("splits__user")
        ):
            balances[expense.paid_by.username] += float(expense.amount)
            for split in expense.splits.all():
                balances[split.user.username] -= float(split.share_amount)

        # Apply settlements: money has already changed hands
        for s in obj.settlements.select_related("from_user", "to_user").filter(
            status="settled"
        ):
            balances[s.from_user.username] += float(s.amount)
            balances[s.to_user.username] -= float(s.amount)

        return balances


class GroupCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Group
        fields = ["id", "name", "description"]
