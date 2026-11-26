package halisoncode.robot;

import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.arguments.ArgumentType;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import java.util.Collection;
import java.util.List;

/**
 * A robot name in a /robot command (issue #435). Brigadier's {@code word()} stops at the first character outside
 * a to z, digits and {@code _-.+}, so {@code /robot spawn Bærer} failed with a parser error before the name rules
 * could answer. This reads up to the next space (or a quoted name) and leaves the rules to
 * {@link RobotCommand#nameProblem}, so a name that breaks them gets the plain answer that says why. Read with
 * {@code StringArgumentType.getString}. Registered with the loader by {@link halisoncode.HalisonCode}, so the command
 * tree reaches the client.
 */
public final class RobotNameArgument implements ArgumentType<String> {
    private static final List<String> EXAMPLES = List.of("Miner", "Bærer", "agent");

    private RobotNameArgument() {
    }

    public static RobotNameArgument name() {
        return new RobotNameArgument();
    }

    @Override
    public String parse(StringReader reader) throws CommandSyntaxException {
        if (reader.canRead() && StringReader.isQuotedStringStart(reader.peek())) return RobotCommand.normalName(reader.readQuotedString());
        int start = reader.getCursor();
        while (reader.canRead() && reader.peek() != ' ') reader.skip();
        return RobotCommand.normalName(reader.getString().substring(start, reader.getCursor()));
    }

    @Override
    public Collection<String> getExamples() {
        return EXAMPLES;
    }
}
