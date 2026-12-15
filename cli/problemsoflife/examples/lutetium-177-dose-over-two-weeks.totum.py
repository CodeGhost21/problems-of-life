# A piece of the cancer bounty: how much of a dose of lutetium-177 is delivered, and when.
#
# Lutetium-177 is used in targeted radiotherapy. Its half-life is 6.647 days (NNDC). The share of
# its decays that has happened after a time t is 1 - 2^(-t / half-life).

_decay = use("decay")

half_life = exact("6.647")  # days


def share_decayed(days):
    return 1 - _decay.chance_to_survive(days, half_life)


@theorem
def most_of_the_dose_is_given_in_the_first_two_weeks():
    """After 14 days, more than 76% of the atoms have decayed."""
    return share_decayed(exact("14")) > exact("0.76")


@theorem
def the_first_week_gives_more_than_half():
    """After 7 days, more than half have decayed: 7 days is longer than one half-life."""
    return share_decayed(exact("7")) > exact("0.5")


@theorem
def a_tenth_is_still_waiting_after_three_weeks():
    """After 21 days, more than 10% of the atoms are still to decay."""
    return 1 - share_decayed(exact("21")) > exact("0.1")
