from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import Profile, Group, GroupMember, Expense, ExpenseSplit, Settlement, Notification
from collections import defaultdict
from django.db.models import Sum
import csv
from django.http import HttpResponse


from .serializers import (
    UserSerializer,
    ProfileSerializer,
    GroupSerializer,
    GroupCreateSerializer,
    ExpenseSerializer,
    NotificationSerializer
)
from rest_framework.exceptions import ValidationError



class RegisterAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get("username")
        email = request.data.get("email")
        password = request.data.get("password")
        display_name = request.data.get("display_name") or username

        if not username or not password:
            return Response({"detail": "Username and password required"}, status=400)

        if User.objects.filter(username=username).exists():
            return Response({"detail": "Username already taken"}, status=400)

        user = User.objects.create_user(username=username, email=email, password=password)
        Profile.objects.create(user=user, display_name=display_name)

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=201,
        )


class MeAPIView(APIView):
    def get(self, request):
        profile, _ = Profile.objects.get_or_create(
            user=request.user, defaults={"display_name": request.user.username}
        )
        return Response(ProfileSerializer(profile).data)


class GroupListCreateAPIView(generics.ListCreateAPIView):
    def get_permissions(self):
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return Group.objects.filter(memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.request.method == "POST":
            return GroupCreateSerializer
        return GroupSerializer

    def perform_create(self, serializer):
        """
        Create a group and add members.

        Request body can include:
        - name (string)
        - description (string, optional)
        - member_usernames (array of strings, optional)
        """
        member_usernames = self.request.data.get("member_usernames", [])

        # Ensure it's a list
        if not isinstance(member_usernames, list):
            raise ValidationError({"member_usernames": "Must be a list of usernames."})

        with transaction.atomic():
            # Create the group
            group = serializer.save(created_by=self.request.user)

            # Always add the creator as owner
            GroupMember.objects.create(
                group=group,
                user=self.request.user,
                role="owner",
            )

            # Fetch additional users by username (excluding the creator)
            extra_users = User.objects.filter(
                username__in=member_usernames
            ).exclude(id=self.request.user.id)

            for user in extra_users:
                # Avoid duplicates if somehow already exists
                GroupMember.objects.get_or_create(
                    group=group,
                    user=user,
                    defaults={"role": "member"},
                )

            # Safety: group must have at least one member
            if group.memberships.count() == 0:
                raise ValidationError({"detail": "A group must have at least one member."})


class GroupReminderAPIView(APIView):
    """
    Send a reminder notification to a group member about their pending amount.

    POST /api/groups/<id>/reminders/
    body: { "to_user_id": 3, "amount": 50.0 }
    """

    def post(self, request, pk):
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        to_user_id = request.data.get("to_user_id")
        amount = request.data.get("amount")

        if not to_user_id or amount is None:
            return Response(
                {"detail": "to_user_id and amount are required."},
                status=400,
            )

        try:
            to_user_id = int(to_user_id)
            amount = float(amount)
        except (TypeError, ValueError):
            return Response(
                {"detail": "to_user_id must be int and amount must be numeric."},
                status=400,
            )

        if amount <= 0:
            return Response({"detail": "amount must be > 0."}, status=400)

        to_user = (
            User.objects.filter(id=to_user_id, group_memberships__group=group)
            .distinct()
            .first()
        )
        if not to_user:
            return Response(
                {"detail": "User must be a member of this group."},
                status=400,
            )

        # Create reminder notification
        Notification.objects.create(
            user=to_user,
            group=group,
            type="reminder",
            message=(
                f"{request.user.username} reminds you to pay "
                f"${amount:.2f} in group '{group.name}'."
            ),
        )

        return Response({"detail": "Reminder sent."}, status=201)


class NotificationListAPIView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).order_by("-created_at")


class NotificationMarkAllReadAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "Marked as read."})


class AddGroupMemberAPIView(APIView):
    """
    Add a member to an existing group by username.

    POST /api/groups/<id>/members/
    body: { "username": "someuser" }
    """

    def post(self, request, pk):
        # Ensure requester belongs to this group
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        # Only owners can add members (you can relax this if you want)
        gm = GroupMember.objects.filter(group=group, user=request.user).first()
        if not gm or gm.role != "owner":
            return Response({"detail": "Only group owners can add members."}, status=403)

        username = request.data.get("username")
        if not username:
            return Response({"detail": "username is required"}, status=400)

        user = User.objects.filter(username=username).first()
        if not user:
            return Response({"detail": "No user found with that username."}, status=404)

        if GroupMember.objects.filter(group=group, user=user).exists():
            return Response({"detail": "User is already a member."}, status=400)

        GroupMember.objects.create(group=group, user=user, role="member")

        # Return updated members list
        memberships = group.memberships.select_related("user").all()
        from .serializers import GroupMemberSerializer

        return Response(GroupMemberSerializer(memberships, many=True).data, status=201)


class GroupDetailAPIView(generics.RetrieveAPIView):
    serializer_class = GroupSerializer

    def get_queryset(self):
        return Group.objects.filter(memberships__user=self.request.user).distinct()


class AddExpenseAPIView(APIView):
    def post(self, request, pk):
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        description = request.data.get("description")
        amount = request.data.get("amount")
        category = request.data.get("category", "other")
        date = request.data.get("date")
        split_user_ids = request.data.get("split_user_ids")
        paid_by_user_id = request.data.get("paid_by_user_id")
        split_type = request.data.get("split_type", "equal")
        split_shares = request.data.get("split_shares")  # list of {user_id, value}

        if not description or not amount or not date:
            return Response({"detail": "description, amount, date required"}, status=400)

        try:
            total_amount = float(amount)
        except (TypeError, ValueError):
            return Response({"detail": "amount must be numeric"}, status=400)

        # Determine payer
        if paid_by_user_id is None:
            payer = request.user
        else:
            try:
                paid_by_user_id = int(paid_by_user_id)
            except (TypeError, ValueError):
                return Response({"detail": "paid_by_user_id must be an integer"}, status=400)

            payer = (
                User.objects.filter(
                    id=paid_by_user_id,
                    group_memberships__group=group,
                )
                .distinct()
                .first()
            )
            if not payer:
                return Response(
                    {"detail": "Payer must be a member of this group."},
                    status=400,
                )

        # Determine participants
        if not split_user_ids:
            split_users = [m.user for m in group.memberships.all()]
        else:
            split_users = list(
                User.objects.filter(
                    id__in=split_user_ids,
                    group_memberships__group=group,
                ).distinct()
            )

        if not split_users:
            return Response({"detail": "No users to split with"}, status=400)

        # Compute shares based on split_type
        user_to_share = {}

        if split_type == "equal":
            share = round(total_amount / len(split_users), 2)
            for u in split_users:
                user_to_share[u.id] = share

        elif split_type == "percentage":
            # split_shares: [{ "user_id": 1, "value": 40 }, ...] (value = percent)
            if not isinstance(split_shares, list) or not split_shares:
                return Response(
                    {"detail": "split_shares (percentages) required for percentage split."},
                    status=400,
                )

            # Build percent map for users in this group
            percent_map = {}
            for item in split_shares:
                try:
                    uid = int(item.get("user_id"))
                    val = float(item.get("value"))
                except (TypeError, ValueError):
                    return Response(
                        {"detail": "user_id must be int and value must be numeric."},
                        status=400,
                    )
                percent_map[uid] = val

            # Only consider selected split_users
            percents = [percent_map.get(u.id, 0.0) for u in split_users]
            total_percent = sum(percents)
            if total_percent <= 0:
                return Response(
                    {"detail": "Total percentage must be > 0."},
                    status=400,
                )

            # Normalize if not exactly 100, but allow small deviation
            # and compute share = total_amount * (percent / total_percent)
            for u, p in zip(split_users, percents):
                share = round(total_amount * (p / total_percent), 2)
                user_to_share[u.id] = share

        elif split_type == "custom":
            # split_shares: [{ "user_id": 1, "value": 300 }, ...] (value = currency)
            if not isinstance(split_shares, list) or not split_shares:
                return Response(
                    {"detail": "split_shares (amounts) required for custom split."},
                    status=400,
                )

            custom_map = {}
            for item in split_shares:
                try:
                    uid = int(item.get("user_id"))
                    val = float(item.get("value"))
                except (TypeError, ValueError):
                    return Response(
                        {"detail": "user_id must be int and value must be numeric."},
                        status=400,
                    )
                custom_map[uid] = val

            # Only consider selected split_users
            sum_custom = 0.0
            for u in split_users:
                amt_share = custom_map.get(u.id, 0.0)
                sum_custom += amt_share
                user_to_share[u.id] = round(amt_share, 2)

            # Allow small rounding error
            if abs(sum_custom - total_amount) > 0.05:
                return Response(
                    {
                        "detail": (
                            f"Sum of custom shares ({sum_custom:.2f}) "
                            f"must match total amount ({total_amount:.2f}) within 0.05."
                        )
                    },
                    status=400,
                )
        else:
            return Response({"detail": "Unknown split_type."}, status=400)

        with transaction.atomic():
            expense = Expense.objects.create(
                group=group,
                description=description,
                amount=total_amount,
                category=category,
                date=date,
                created_by=request.user,
                paid_by=payer,
                split_type=split_type,
            )
            splits = [
                ExpenseSplit(
                    expense=expense,
                    user=u,
                    share_amount=user_to_share[u.id],
                )
                for u in split_users
            ]
            ExpenseSplit.objects.bulk_create(splits)

        return Response(ExpenseSerializer(expense).data, status=201)



class GroupSettlementAPIView(APIView):
    """
    Record a settlement between two group members.

    POST /api/groups/<id>/settlements/
    body: { "from_user_id": 1, "to_user_id": 2, "amount": 50.0 }
    """

    def post(self, request, pk):
        # Ensure requester belongs to this group
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        from_user_id = request.data.get("from_user_id")
        to_user_id = request.data.get("to_user_id")
        amount = request.data.get("amount")

        # Basic validation
        if not from_user_id or not to_user_id or not amount:
            return Response(
                {"detail": "from_user_id, to_user_id and amount are required."},
                status=400,
            )

        try:
            from_user_id = int(from_user_id)
            to_user_id = int(to_user_id)
            amount = float(amount)
        except (TypeError, ValueError):
            return Response(
                {"detail": "from_user_id, to_user_id must be integers and amount must be numeric."},
                status=400,
            )

        if amount <= 0:
            return Response({"detail": "amount must be > 0."}, status=400)

        if from_user_id == to_user_id:
            return Response({"detail": "from_user_id and to_user_id cannot be the same."}, status=400)

        # Ensure both users are members of this group
        from_user = (
            User.objects.filter(id=from_user_id, group_memberships__group=group)
            .distinct()
            .first()
        )
        to_user = (
            User.objects.filter(id=to_user_id, group_memberships__group=group)
            .distinct()
            .first()
        )

        if not from_user or not to_user:
            return Response(
                {"detail": "Both users must be members of this group."},
                status=400,
            )

        settlement = Settlement.objects.create(
            group=group,
            from_user=from_user,
            to_user=to_user,
            amount=amount,
            status="settled",
            settled_at=timezone.now(),
        )

        # Notification to the receiver
        Notification.objects.create(
            user=to_user,
            group=group,
            type="settlement",
            message=(
                f"{from_user.username} settled ${amount:.2f} with you "
                f"in group '{group.name}'."
            ),
        )


        # Return updated group data with new balances
        group.refresh_from_db()
        serializer = GroupSerializer(group)
        return Response(serializer.data, status=201)


class GroupAutoSettleAPIView(APIView):
    """
    Automatically compute a minimal set of settlements between members
    to clear all outstanding balances, similar to Splitwise's 'Settle up'.

    POST /api/groups/<id>/settlements/auto/
    """

    def post(self, request, pk):
        from collections import defaultdict

        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        # Build balances per user (same logic as GroupSerializer.get_balances)
        balances = defaultdict(float)
        memberships = list(group.memberships.select_related("user"))
        username_to_user = {m.user.username: m.user for m in memberships}

        # Initialize
        for m in memberships:
            balances[m.user.username] = 0.0

        # Apply expenses
        for expense in group.expenses.select_related("paid_by").prefetch_related("splits__user"):
            balances[expense.paid_by.username] += float(expense.amount)
            for split in expense.splits.all():
                balances[split.user.username] -= float(split.share_amount)

        # Apply existing settled settlements
        for s in group.settlements.select_related("from_user", "to_user").filter(status="settled"):
            balances[s.from_user.username] += float(s.amount)
            balances[s.to_user.username] -= float(s.amount)

        # Split into creditors and debtors
        epsilon = 0.01  # ignore tiny rounding leftovers
        debtors = []    # (User, amount_owed)
        creditors = []  # (User, amount_to_receive)

        for username, bal in balances.items():
            if bal < -epsilon:
                debtors.append([username_to_user[username], -bal])
            elif bal > epsilon:
                creditors.append([username_to_user[username], bal])

        if not debtors or not creditors:
            return Response(
                {"detail": "Nothing to settle. Balances are already even."},
                status=200,
            )

        # Sort largest amounts first (greedy minimal-number-of-transfers style)
        debtors.sort(key=lambda x: x[1], reverse=True)
        creditors.sort(key=lambda x: x[1], reverse=True)

        settlements_created = []

        with transaction.atomic():
            i = j = 0
            while i < len(debtors) and j < len(creditors):
                debtor, d_amt = debtors[i]
                creditor, c_amt = creditors[j]

                pay_amount = round(min(d_amt, c_amt), 2)
                if pay_amount <= epsilon:
                    break

                # Create a settlement record: debtor pays creditor
                Settlement.objects.create(
                    group=group,
                    from_user=debtor,
                    to_user=creditor,
                    amount=pay_amount,
                    status="settled",
                    settled_at=timezone.now(),
                )

                # Notification to the receiver
                Notification.objects.create(
                    user=creditor,
                    group=group,
                    type="settlement",
                    message=(
                        f"{debtor.username} settled ${pay_amount:.2f} with you "
                        f"in group '{group.name}'."
                    ),
                )


                settlements_created.append(
                    {
                        "from": debtor.username,
                        "to": creditor.username,
                        "amount": pay_amount,
                    }
                )

                d_amt -= pay_amount
                c_amt -= pay_amount

                debtors[i][1] = d_amt
                creditors[j][1] = c_amt

                if d_amt <= epsilon:
                    i += 1
                if c_amt <= epsilon:
                    j += 1

        group.refresh_from_db()
        serialized_group = GroupSerializer(group).data

        return Response(
            {"group": serialized_group, "settlements": settlements_created},
            status=201,
        )


class GroupAnalyticsAPIView(APIView):
    """
    GET /api/groups/<id>/analytics/

    Returns:
    {
      "by_payer": { "userA": 120.0, "userB": 80.0 },
      "category_totals": { "food": 100.0, "travel": 50.0, "rent": 50.0 },
      "monthly_totals": { "2025-10": 130.0, "2025-11": 70.0 },
      "top_categories": [
        { "category": "food", "total": 100.0 },
        { "category": "travel", "total": 50.0 },
        ...
      ]
    }
    """

    def get(self, request, pk):
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        expenses = group.expenses.select_related("paid_by")

        by_payer = defaultdict(float)
        category_totals = defaultdict(float)
        monthly_totals = defaultdict(float)

        for exp in expenses:
            amount = float(exp.amount)

            # by payer
            if exp.paid_by:
                by_payer[exp.paid_by.username] += amount

            # by category
            if exp.category:
                category_totals[exp.category] += amount

            # by month (YYYY-MM)
            if exp.date:
                month_key = exp.date.strftime("%Y-%m")
                monthly_totals[month_key] += amount

        # build top_categories sorted by total desc
        top_categories = sorted(
            (
                {"category": cat, "total": total}
                for cat, total in category_totals.items()
            ),
            key=lambda x: x["total"],
            reverse=True,
        )

        data = {
            "by_payer": by_payer,
            "category_totals": category_totals,
            "monthly_totals": monthly_totals,
            "top_categories": top_categories,
        }
        return Response(data, status=200)

class GroupCSVReportAPIView(APIView):
    """
    GET /api/groups/<id>/report/?month=YYYY-MM (optional)

    Returns a CSV file with:
    - Expenses (date, description, amount, category, paid_by)
    - Settlements (date, from_user, to_user, amount)
    """

    def get(self, request, pk):
        group = Group.objects.filter(memberships__user=request.user, pk=pk).first()
        if not group:
            return Response({"detail": "Not authorized for this group"}, status=403)

        month = request.query_params.get("month")  # e.g. "2025-11"

        expenses_qs = group.expenses.select_related("paid_by")
        settlements_qs = group.settlements.select_related("from_user", "to_user").filter(
            status="settled"
        )

        # Filter by month if provided
        if month:
            try:
                year_str, month_str = month.split("-")
                year = int(year_str)
                month_int = int(month_str)
            except (ValueError, TypeError):
                return Response(
                    {"detail": "month must be in YYYY-MM format."},
                    status=400,
                )

            expenses_qs = expenses_qs.filter(
                date__year=year,
                date__month=month_int,
            )
            settlements_qs = settlements_qs.filter(
                settled_at__year=year,
                settled_at__month=month_int,
            )

        # Prepare HTTP response as CSV
        filename = f"group_{group.id}_report"
        if month:
            filename += f"_{month}"

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = f'attachment; filename="{filename}.csv"'

        writer = csv.writer(response)

        # Header
        writer.writerow(["Group", group.name])
        writer.writerow([])

        # Expenses section
        writer.writerow(["Expenses"])
        writer.writerow(
            ["Date", "Description", "Amount", "Category", "Paid by"]
        )

        for exp in expenses_qs:
            writer.writerow(
                [
                    exp.date.isoformat() if exp.date else "",
                    exp.description,
                    f"{exp.amount:.2f}",
                    exp.category,
                    exp.paid_by.username if exp.paid_by else "",
                ]
            )

        writer.writerow([])

        # Settlements section
        writer.writerow(["Settlements"])
        writer.writerow(
            ["Settled at", "From", "To", "Amount"]
        )

        for s in settlements_qs:
            writer.writerow(
                [
                    s.settled_at.isoformat() if s.settled_at else "",
                    s.from_user.username if s.from_user else "",
                    s.to_user.username if s.to_user else "",
                    f"{s.amount:.2f}",
                ]
            )

        return response
