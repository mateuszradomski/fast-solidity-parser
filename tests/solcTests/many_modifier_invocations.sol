contract C {
    modifier a { _; }
    modifier b { _; }
    modifier c { _; }
    modifier d { _; }
    function f() public a b c d a b c d a b c d a b c d {}
}
