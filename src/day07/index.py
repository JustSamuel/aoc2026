# /// script
# requires-python = ">=3.12"
# dependencies = ["sympy"]
# ///
from sympy import Eq, Symbol, linsolve


def equations(rules, axis):
    i = "xy".index(axis)

    def var(name):
        return Symbol(f"{name}.{axis}")

    for rule in rules:
        match rule:
            case {"kind": "at", "id": name, "point": point}:
                yield Eq(var(name), point[i])
            case {"kind": "offset", "id": name, "from": source, "delta": delta}:
                yield Eq(var(name), var(source) + delta[i])
            case {"kind": "between", "id": name, "a": a, "b": b}:
                yield Eq(2 * var(name), var(a) + var(b))


def locate(rules, target, axis):
    eqs = list(equations(rules, axis))
    variables = sorted(set().union(*(eq.free_symbols for eq in eqs)), key=str)
    goal = Symbol(f"{target}.{axis}")

    (solution,) = linsolve(eqs, variables)
    value = solution[variables.index(goal)]
    return value


def main(rules, target="X"):
    return ",".join(str(locate(rules, target, axis)) for axis in "xy")
