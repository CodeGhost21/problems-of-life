# Why a nicotine pouch can act faster than the same nicotine at blood pH.
#
# Nicotine's protonated form has a pKa near 8.0. Only the uncharged free base crosses a membrane
# quickly. Henderson and Hasselbalch: the free-base share is 1 / (1 + 10^(pKa - pH)). Pouches are
# often buffered near pH 8.5 (a typical figure; products differ).

def free_base_share(pka, ph):
    # 10 to a power that is not a whole number is not exact, so totum asks for exp and log: the
    # result is a number with a proven error bound, not a rounded float.
    return 1 / (1 + exp((pka - ph) * log(exact("10"))))


pka = exact("8.0")


@theorem
def at_blood_ph_one_molecule_in_five_is_free_base():
    """At pH 7.4, between 19% and 21% of nicotine is free base."""
    share = free_base_share(pka, exact("7.4"))
    return exact("0.19") < share < exact("0.21")


@theorem
def a_pouch_at_ph_8_5_has_more_than_three_times_as_much():
    """At pH 8.5, more than three times the share at pH 7.4 is free base."""
    return free_base_share(pka, exact("8.5")) > 3 * free_base_share(pka, exact("7.4"))


@theorem
def at_the_pka_it_is_exactly_half():
    """At pH equal to the pKa, exactly half is free base."""
    return free_base_share(pka, pka) == exact("0.5")
